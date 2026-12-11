package in.bushansirgur.foodiesapi;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import in.bushansirgur.foodiesapi.repository.UserRepository;
import in.bushansirgur.foodiesapi.entity.UserEntity;
import java.util.Optional;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "spring.data.mongodb.uri=mongodb://localhost:27017/foodies_tests")
@AutoConfigureMockMvc
class FoodiesapiApplicationTests {

    @Autowired MockMvc mvc;
    @MockitoBean UserRepository users;
    @MockitoBean in.bushansirgur.foodiesapi.repository.OrderRepository orders;
    @Autowired in.bushansirgur.foodiesapi.util.JwtUtil jwt;

    @Test
    void adminEndpointsRejectAnonymousAndCustomers() throws Exception {
        mvc.perform(get("/api/orders/all")).andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/foods/food1")).andExpect(status().isUnauthorized());
        when(users.findByEmailIgnoreCase("customer@example.com")).thenReturn(Optional.of(
                UserEntity.builder().id("u1").email("customer@example.com").password("hash").role("USER").build()));
        String token = jwt.generateToken(org.springframework.security.core.userdetails.User
                .withUsername("customer@example.com").password("hash").roles("USER").build());
        mvc.perform(get("/api/orders/all").header("Authorization", "Bearer " + token)).andExpect(status().isForbidden());
        mvc.perform(delete("/api/foods/food1").header("Authorization", "Bearer " + token)).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/session").header("Authorization", "Bearer " + token)).andExpect(status().isForbidden());
    }

    @Test
    void adminRoleIsLoadedFromDatabase() throws Exception {
        when(users.findByEmailIgnoreCase("admin@example.com")).thenReturn(Optional.of(
                UserEntity.builder().id("admin1").email("admin@example.com").password("hash").role("ADMIN").build()));
        String token = jwt.generateToken(org.springframework.security.core.userdetails.User
                .withUsername("admin@example.com").password("hash").roles("USER").build());
        mvc.perform(get("/api/admin/session").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.role").value("ADMIN"));
        mvc.perform(get("/api/orders/all").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
    }

    @Test
    void oversizedUtf8PasswordReturns400() throws Exception {
        String body = "{\"name\":\"Test\",\"email\":\"test@example.com\",\"password\":\"" + "密".repeat(30) + "\"}";
        mvc.perform(post("/api/register").contentType("application/json").content(body))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/login").contentType("application/json").content(body))
                .andExpect(status().isBadRequest());
    }

    @Test
    void personalOrdersRequireAuthentication() throws Exception {
        mvc.perform(get("/api/orders")).andExpect(status().isUnauthorized());
    }

    @Test
    void malformedJwtReturns401InsteadOf500() throws Exception {
        mvc.perform(get("/api/cart").header("Authorization", "Bearer broken-token"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.message").exists());
    }

    @Test
    void invalidRegistrationReturns400() throws Exception {
        mvc.perform(post("/api/register").contentType("application/json")
                        .content("{\"name\":\"\",\"email\":\"bad\",\"password\":\"x\"}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").exists());
    }

    @Test
    void duplicateRegistrationReturns409() throws Exception {
        when(users.findByEmailIgnoreCase("test@example.com")).thenReturn(Optional.of(UserEntity.builder().id("u1").build()));
        mvc.perform(post("/api/register").contentType("application/json")
                        .content("{\"name\":\"Test\",\"email\":\"TEST@example.com\",\"password\":\"password123\"}"))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.message").exists());
    }

    @Test
    void incorrectCredentialsReturn401() throws Exception {
        mvc.perform(post("/api/login").contentType("application/json")
                        .content("{\"email\":\"missing@example.com\",\"password\":\"password123\"}"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.message").exists());
    }

	@Test
	void contextLoads() {
	}

}
