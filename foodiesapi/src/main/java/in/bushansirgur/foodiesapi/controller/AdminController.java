package in.bushansirgur.foodiesapi.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.Map;

@RestController
public class AdminController {
    @GetMapping("/api/admin/session")
    public Map<String, String> session(Authentication authentication) {
        return Map.of("email", authentication.getName(), "role", "ADMIN");
    }
}
