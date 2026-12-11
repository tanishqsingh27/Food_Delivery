package in.bushansirgur.foodiesapi.io;

import lombok.Builder;
import lombok.Data;
import lombok.AllArgsConstructor;
import lombok.NoArgsConstructor;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class OrderRequest {

    @NotEmpty(message = "Order must contain at least one food")
    private List<@NotNull @Valid OrderItem> orderedItems;
    @NotBlank(message = "Delivery address is required")
    private String userAddress;
    private double amount;
    @NotBlank(message = "Email is required")
    @Email(message = "Enter a valid email address")
    private String email;
    @NotBlank(message = "Phone number is required")
    private String phoneNumber;
    private String orderStatus;
    @Builder.Default
    @jakarta.validation.constraints.Pattern(regexp = "ONLINE|COD", message = "Choose a valid payment method")
    @NotNull
    private String paymentMethod = "ONLINE";

}
