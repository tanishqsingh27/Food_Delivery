package in.bushansirgur.foodiesapi.service;

import com.razorpay.Order;
import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import in.bushansirgur.foodiesapi.entity.FoodEntity;
import in.bushansirgur.foodiesapi.entity.OrderEntity;
import in.bushansirgur.foodiesapi.io.OrderItem;
import in.bushansirgur.foodiesapi.io.OrderRequest;
import in.bushansirgur.foodiesapi.io.OrderResponse;
import in.bushansirgur.foodiesapi.repository.CartRepository;
import in.bushansirgur.foodiesapi.repository.FoodRepository;
import in.bushansirgur.foodiesapi.repository.OrderRepository;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class OrderServiceImpl implements OrderService {
    private final OrderRepository orderRepository;
    private final UserService userService;
    private final CartRepository cartRepository;
    private final FoodRepository foodRepository;
    private final String razorpayKey;
    private final String razorpaySecret;

    public OrderServiceImpl(OrderRepository orderRepository, UserService userService, CartRepository cartRepository,
                            FoodRepository foodRepository, @Value("${razorpay_key:}") String razorpayKey,
                            @Value("${razorpay_secret_key:}") String razorpaySecret) {
        this.orderRepository = orderRepository;
        this.userService = userService;
        this.cartRepository = cartRepository;
        this.foodRepository = foodRepository;
        this.razorpayKey = razorpayKey;
        this.razorpaySecret = razorpaySecret;
    }

    @Override
    public OrderResponse createOrderWithPayment(OrderRequest request) throws RazorpayException {
        String userId = userService.findByUserId();
        boolean cashOnDelivery = "COD".equals(request.getPaymentMethod());
        if (!cashOnDelivery && !"ONLINE".equals(request.getPaymentMethod())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a valid payment method");
        }
        if (!cashOnDelivery) requirePaymentsConfigured();
        List<OrderItem> items = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;
        for (OrderItem item : request.getOrderedItems()) {
            FoodEntity food = foodRepository.findById(item.getFoodId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "An ordered food is no longer available"));
            BigDecimal lineTotal = BigDecimal.valueOf(food.getPrice()).multiply(BigDecimal.valueOf(item.getQuantity()));
            subtotal = subtotal.add(lineTotal);
            items.add(OrderItem.builder().foodId(food.getId()).quantity(item.getQuantity()).price(food.getPrice())
                    .category(food.getCategory()).imageUrl(food.getImageUrl()).description(food.getDescription())
                    .name(food.getName()).build());
        }
        // Match the cart: 10% tax and a flat Rs 10 delivery fee. Prices always come from the catalog.
        BigDecimal total = subtotal.add(subtotal.multiply(new BigDecimal("0.10"))).add(BigDecimal.TEN)
                .setScale(2, RoundingMode.HALF_UP);
        JSONObject paymentRequest = new JSONObject();
        paymentRequest.put("amount", total.movePointRight(2).longValueExact());
        paymentRequest.put("currency", "INR");
        paymentRequest.put("payment_capture", 1);
        String providerOrderId = null;
        if (!cashOnDelivery) {
            Order razorpayOrder = new RazorpayClient(razorpayKey, razorpaySecret).orders.create(paymentRequest);
            providerOrderId = razorpayOrder.get("id");
        }
        OrderEntity order = OrderEntity.builder().userId(userId).userAddress(request.getUserAddress())
                .phoneNumber(request.getPhoneNumber()).email(request.getEmail()).orderedItems(items)
                .amount(total.doubleValue()).paymentStatus(cashOnDelivery ? "Cash on delivery" : "Pending")
                .orderStatus(cashOnDelivery ? "Food Preparing" : "Awaiting payment")
                .razorpayOrderId(providerOrderId).build();
        OrderResponse response = convertToResponse(orderRepository.save(order));
        if (cashOnDelivery) cartRepository.deleteByUserId(userId);
        else response.setRazorpayKeyId(razorpayKey);
        return response;
    }

    @Override
    public void verifyPayment(Map<String, String> paymentData, String status) {
        requirePaymentsConfigured();
        String orderId = paymentData.get("razorpay_order_id");
        String paymentId = paymentData.get("razorpay_payment_id");
        String signature = paymentData.get("razorpay_signature");
        if (orderId == null || orderId.isBlank() || paymentId == null || paymentId.isBlank()
                || signature == null || !signature.matches("[0-9a-fA-F]{64}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Incomplete payment verification details");
        }
        OrderEntity order = orderRepository.findByRazorpayOrderId(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        requireOwner(order);
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(razorpaySecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] expected = mac.doFinal((order.getRazorpayOrderId() + "|" + paymentId).getBytes(StandardCharsets.UTF_8));
            if (!MessageDigest.isEqual(expected, HexFormat.of().parseHex(signature))) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment signature verification failed");
            }
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Unable to verify payment", ex);
        }
        // Retrying an already verified payment must not clear a newly created shopping cart.
        if ("Paid".equalsIgnoreCase(order.getPaymentStatus())) {
            if (!paymentId.equals(order.getRazorpayPaymentId())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Order has already been paid");
            }
            return;
        }
        order.setPaymentStatus("Paid");
        order.setOrderStatus("Food Preparing");
        order.setRazorpaySignature(signature);
        order.setRazorpayPaymentId(paymentId);
        orderRepository.save(order);
        cartRepository.deleteByUserId(order.getUserId());
    }

    @Override
    public List<OrderResponse> getUserOrders() {
        return orderRepository.findByUserId(userService.findByUserId()).stream().map(this::convertToResponse).toList();
    }

    @Override
    public void removeOrder(String orderId) {
        OrderEntity order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        requireOwner(order);
        if (!"Pending".equalsIgnoreCase(order.getPaymentStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A confirmed order cannot be deleted");
        }
        orderRepository.deleteById(orderId);
    }

    @Override
    public List<OrderResponse> getOrdersOfAllUsers() {
        return orderRepository.findAll().stream().map(this::convertToResponse).toList();
    }

    @Override
    public void updateOrderStatus(String orderId, String status) {
        if (!Set.of("Preparing", "Food Preparing", "Out for delivery", "Delivered").contains(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid order status");
        }
        OrderEntity order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        if ("Pending".equalsIgnoreCase(order.getPaymentStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Payment must be verified before preparing this order");
        }
        order.setOrderStatus(status);
        orderRepository.save(order);
    }

    private void requireOwner(OrderEntity order) {
        if (!userService.findByUserId().equals(order.getUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This order belongs to another account");
        }
    }

    private void requirePaymentsConfigured() {
        if (razorpayKey.isBlank() || razorpaySecret.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Online payments are not configured. Set RAZORPAY_KEY and RAZORPAY_SECRET_KEY on the API.");
        }
    }

    @Override
    public Map<String, Object> paymentConfig() {
        return Map.of("onlineAvailable", !razorpayKey.isBlank() && !razorpaySecret.isBlank(),
                "cashOnDeliveryAvailable", true);
    }

    private OrderResponse convertToResponse(OrderEntity order) {
        return OrderResponse.builder().id(order.getId()).amount(order.getAmount()).userAddress(order.getUserAddress())
                .userId(order.getUserId()).razorpayOrderId(order.getRazorpayOrderId()).paymentStatus(order.getPaymentStatus())
                .orderStatus(order.getOrderStatus()).email(order.getEmail()).phoneNumber(order.getPhoneNumber())
                .orderedItems(order.getOrderedItems()).build();
    }
}
