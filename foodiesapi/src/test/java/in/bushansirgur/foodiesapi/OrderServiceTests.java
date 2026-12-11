package in.bushansirgur.foodiesapi;

import in.bushansirgur.foodiesapi.entity.OrderEntity;
import in.bushansirgur.foodiesapi.entity.FoodEntity;
import in.bushansirgur.foodiesapi.io.OrderItem;
import java.util.List;
import in.bushansirgur.foodiesapi.io.OrderRequest;
import in.bushansirgur.foodiesapi.repository.CartRepository;
import in.bushansirgur.foodiesapi.repository.FoodRepository;
import in.bushansirgur.foodiesapi.repository.OrderRepository;
import in.bushansirgur.foodiesapi.service.OrderServiceImpl;
import in.bushansirgur.foodiesapi.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class OrderServiceTests {
    private final OrderRepository orders = mock(OrderRepository.class);
    private final UserService users = mock(UserService.class);
    private final CartRepository carts = mock(CartRepository.class);
    private final FoodRepository foods = mock(FoodRepository.class);
    private OrderServiceImpl service;
    private OrderEntity order;

    @BeforeEach
    void setup() {
        service = new OrderServiceImpl(orders, users, carts, foods, "test-key", "test-secret");
        order = OrderEntity.builder().id("order1").userId("user1").razorpayOrderId("provider1")
                .paymentStatus("Pending").build();
        when(users.findByUserId()).thenReturn("user1");
        when(orders.findByRazorpayOrderId("provider1")).thenReturn(Optional.of(order));
        when(orders.findById("order1")).thenReturn(Optional.of(order));
    }

    @Test
    void forgedPaymentDoesNotMarkPaidOrClearCart() {
        var error = assertThrows(ResponseStatusException.class, () -> service.verifyPayment(
                Map.of("razorpay_order_id", "provider1", "razorpay_payment_id", "payment1",
                        "razorpay_signature", "0".repeat(64)), "Paid"));
        assertEquals(400, error.getStatusCode().value());
        assertEquals("Pending", order.getPaymentStatus());
        verify(orders, never()).save(any());
        verifyNoInteractions(carts);
    }

    @Test
    void validPaymentIsIdempotent() throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec("test-secret".getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String signature = HexFormat.of().formatHex(mac.doFinal("provider1|payment1".getBytes(StandardCharsets.UTF_8)));
        Map<String, String> payment = Map.of("razorpay_order_id", "provider1", "razorpay_payment_id", "payment1",
                "razorpay_signature", signature);
        service.verifyPayment(payment, "Paid");
        service.verifyPayment(payment, "Paid");
        assertEquals("Paid", order.getPaymentStatus());
        verify(orders, times(1)).save(order);
        verify(carts, times(1)).deleteByUserId("user1");
    }

    @Test
    void anotherUserCannotDeleteAnOrder() {
        when(users.findByUserId()).thenReturn("user2");
        var error = assertThrows(ResponseStatusException.class, () -> service.removeOrder("order1"));
        assertEquals(403, error.getStatusCode().value());
        verify(orders, never()).deleteById(anyString());
    }

    @Test
    void paidOrderCannotBeDeleted() {
        order.setPaymentStatus("Paid");
        var error = assertThrows(ResponseStatusException.class, () -> service.removeOrder("order1"));
        assertEquals(409, error.getStatusCode().value());
        verify(orders, never()).deleteById(anyString());
    }

    @Test
    void missingPaymentConfigDoesNotCreateOrphanOrder() {
        service = new OrderServiceImpl(orders, users, carts, foods, "", "");
        var error = assertThrows(ResponseStatusException.class,
                () -> service.createOrderWithPayment(OrderRequest.builder().build()));
        assertEquals(503, error.getStatusCode().value());
        verify(orders, never()).save(any());
    }

    @Test
    void cashOnDeliveryWorksWithoutGatewayAndUsesCatalogPrices() throws Exception {
        service = new OrderServiceImpl(orders, users, carts, foods, "", "");
        when(foods.findById("food1")).thenReturn(Optional.of(FoodEntity.builder()
                .id("food1").name("Meal").price(100).build()));
        when(orders.save(any())).thenAnswer(call -> {
            OrderEntity saved = call.getArgument(0);
            saved.setId("cod1");
            return saved;
        });
        var response = service.createOrderWithPayment(OrderRequest.builder().paymentMethod("COD")
                .amount(1).orderedItems(List.of(OrderItem.builder().foodId("food1").quantity(2).price(1).build()))
                .userAddress("Test address").email("test@example.com").phoneNumber("9876543210").build());
        assertEquals(230, response.getAmount());
        assertEquals("Cash on delivery", response.getPaymentStatus());
        assertEquals("Food Preparing", response.getOrderStatus());
        assertNull(response.getRazorpayOrderId());
        assertNull(response.getRazorpayKeyId());
        verify(carts).deleteByUserId("user1");
    }

    @Test
    void failedCodSavePreservesCart() {
        when(foods.findById("food1")).thenReturn(Optional.of(FoodEntity.builder().id("food1").price(100).build()));
        when(orders.save(any())).thenThrow(new IllegalStateException("Storage unavailable"));
        assertThrows(IllegalStateException.class, () -> service.createOrderWithPayment(OrderRequest.builder()
                .paymentMethod("COD").orderedItems(List.of(OrderItem.builder().foodId("food1").quantity(1).build())).build()));
        verifyNoInteractions(carts);
    }

    @Test
    void configReportsAvailabilityWithoutExposingCredentials() {
        assertEquals(Map.of("onlineAvailable", true, "cashOnDeliveryAvailable", true), service.paymentConfig());
        service = new OrderServiceImpl(orders, users, carts, foods, "key-only", "");
        assertEquals(Map.of("onlineAvailable", false, "cashOnDeliveryAvailable", true), service.paymentConfig());
    }

    @Test
    void unpaidOnlineOrderCannotBePrepared() {
        var error = assertThrows(ResponseStatusException.class, () -> service.updateOrderStatus("order1", "Food Preparing"));
        assertEquals(409, error.getStatusCode().value());
        verify(orders, never()).save(any());
    }

    @Test
    void codOrderCanBeDeliveredButCannotBeDeleted() {
        order.setPaymentStatus("Cash on delivery");
        service.updateOrderStatus("order1", "Delivered");
        assertEquals("Delivered", order.getOrderStatus());
        assertEquals("Cash on delivery", order.getPaymentStatus());
        assertThrows(ResponseStatusException.class, () -> service.removeOrder("order1"));
        verify(orders, never()).deleteById(anyString());
    }
}
