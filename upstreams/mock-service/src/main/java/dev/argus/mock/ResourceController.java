package dev.argus.mock;

import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/**
 * Sample resources of the demo backend. The same application runs as Users, Orders and
 * Products; SERVICE_NAME only labels the copy, so the gateway's choice of copy is visible.
 * Every answer first applies the current fault mode (see {@link FaultController}).
 */
@RestController
public class ResourceController {

    static final String SERVICE_HEADER = "X-Mock-Service";

    private final String serviceName;
    private final FaultState faultState;

    public ResourceController(@Value("${mock.service-name}") String serviceName,
                              FaultState faultState) {
        this.serviceName = serviceName;
        this.faultState = faultState;
    }

    @GetMapping({"/orders", "/api/orders"})
    public ResponseEntity<Object> orderList() {
        return answer(List.of(
                new Order(1, "Pizza", "DELIVERED"),
                new Order(2, "Burger", "PREPARING"),
                new Order(3, "Sushi", "SHIPPED")));
    }

    @GetMapping({"/orders/{id}", "/api/orders/{id}"})
    public ResponseEntity<Object> order(@PathVariable long id) {
        return answer(new Order(id, "Pizza", "DELIVERED"));
    }

    @GetMapping({"/users", "/api/users"})
    public ResponseEntity<Object> userList() {
        return answer(List.of(
                new User(1, "Alice Johnson", "alice@example.com"),
                new User(2, "Bob Smith", "bob@example.com"),
                new User(3, "Charlie Brown", "charlie@example.com")));
    }

    @GetMapping({"/users/{id}", "/api/users/{id}"})
    public ResponseEntity<Object> user(@PathVariable long id) {
        return answer(new User(id, "Sample User " + id, "user" + id + "@example.com"));
    }

    @GetMapping({"/products", "/api/products"})
    public ResponseEntity<Object> productList() {
        return answer(List.of(
                new Product(1, "Laptop", 999.99),
                new Product(2, "Headphones", 49.99),
                new Product(3, "Keyboard", 79.99)));
    }

    @GetMapping({"/products/{id}", "/api/products/{id}"})
    public ResponseEntity<Object> product(@PathVariable long id) {
        return answer(new Product(id, "Sample Product " + id, 9.99));
    }

    /**
     * Health check target for the gateway. It follows the fault mode like every other answer,
     * so an injected fault is visible to the gateway's active health checks.
     */
    @GetMapping("/health")
    public ResponseEntity<Object> health() {
        return answer(Map.of("status", "UP"));
    }

    private ResponseEntity<Object> answer(Object body) {
        FaultMode mode = faultState.current();
        if (mode == FaultMode.FAIL) {
            return ResponseEntity.internalServerError()
                    .header(SERVICE_HEADER, serviceName)
                    .body(Map.of("error", "injected failure"));
        }
        if (mode == FaultMode.SLOW) {
            pause();
        }
        return ResponseEntity.ok().header(SERVICE_HEADER, serviceName).body(body);
    }

    private void pause() {
        try {
            Thread.sleep(faultState.slowDelay());
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
        }
    }

    record Order(long id, String item, String status) { }

    record User(long id, String name, String email) { }

    record Product(long id, String name, double price) { }
}
