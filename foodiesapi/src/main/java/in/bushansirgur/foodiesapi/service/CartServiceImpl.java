package in.bushansirgur.foodiesapi.service;

import in.bushansirgur.foodiesapi.entity.CartEntity;
import in.bushansirgur.foodiesapi.io.CartRequest;
import in.bushansirgur.foodiesapi.io.CartResponse;
import in.bushansirgur.foodiesapi.repository.CartRepository;
import in.bushansirgur.foodiesapi.repository.FoodRepository;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@Service
@AllArgsConstructor
public class CartServiceImpl implements CartService {

    private final CartRepository cartRepository;
    private final UserService userService;
    private final FoodRepository foodRepository;
    private final MongoTemplate mongoTemplate;
    @Override
    public CartResponse addToCart(CartRequest request) {
        validateFoodId(request.getFoodId());
        if (!foodRepository.existsById(request.getFoodId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Food not found");
        }
        String loggedInUserId = userService.findByUserId();
        Optional<CartEntity> cartOptional = cartRepository.findByUserId(loggedInUserId);
        CartEntity cart = cartOptional.orElseGet(() -> new CartEntity(loggedInUserId, new HashMap<>()));
        Map<String, Integer> cartItems = cart.getItems();
        cartItems.put(request.getFoodId(), cartItems.getOrDefault(request.getFoodId(), 0)+1);
        cart.setItems(cartItems);
        cart = cartRepository.save(cart);
        return convertToResponse(cart);
    }

    @Override
    public CartResponse getCart() {
        String loggedInUserId = userService.findByUserId();
        CartEntity entity = cartRepository.findByUserId(loggedInUserId)
                .orElse(new CartEntity(null, loggedInUserId, new HashMap<>()));
        return convertToResponse(entity);
    }

    @Override
    public void clearCart() {
        String loggedInUserId = userService.findByUserId();
        cartRepository.deleteByUserId(loggedInUserId);
    }

    @Override
    public CartResponse removeFromCart(CartRequest cartRequest) {
        validateFoodId(cartRequest.getFoodId());
        String loggedInUserId = userService.findByUserId();
        CartEntity entity = cartRepository.findByUserId(loggedInUserId)
                .orElseGet(() -> new CartEntity(loggedInUserId, new HashMap<>()));
        Map<String, Integer> cartItems = entity.getItems();
        if(cartItems.containsKey(cartRequest.getFoodId())){
            int currentQty = cartItems.get(cartRequest.getFoodId());

            // I have changes from > 0 to > 1

            if(currentQty > 1){
                cartItems.put(cartRequest.getFoodId(), currentQty-1);
            }else {
                cartItems.remove(cartRequest.getFoodId());
            }
            entity = cartRepository.save(entity);
        }
        return convertToResponse(entity);
    }

    @Override
    public CartResponse removeItem(String foodId) {
        validateFoodId(foodId);
        String userId = userService.findByUserId();
        CartEntity cart = mongoTemplate.findAndModify(Query.query(Criteria.where("userId").is(userId)),
                new Update().unset("items." + foodId), FindAndModifyOptions.options().returnNew(true), CartEntity.class);
        return convertToResponse(cart == null ? new CartEntity(userId, new HashMap<>()) : cart);
    }

    private void validateFoodId(String foodId) {
        if (foodId == null || foodId.isBlank() || foodId.contains(".") || foodId.contains("$") || foodId.contains("/")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid foodId");
        }
    }

    private  CartResponse convertToResponse(CartEntity cartEntity) {
        return CartResponse.builder()
                .id(cartEntity.getId())
                .userId(cartEntity.getUserId())
                .items(cartEntity.getItems())
                .build();
    }
}
