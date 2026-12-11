package in.bushansirgur.foodiesapi.io;

import lombok.Builder;
import lombok.Data;
import lombok.AllArgsConstructor;
import lombok.NoArgsConstructor;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;


@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class OrderItem {

    @NotBlank(message = "Food id is required")
    private String foodId;
    @Min(value = 1, message = "Quantity must be positive")
    @Max(value = 100, message = "Quantity must not exceed 100")
    private int quantity;
    private double price;
    private String category;
    private String imageUrl;
    private String description;
    private String name;
}
