package in.bushansirgur.foodiesapi.service;

import in.bushansirgur.foodiesapi.entity.FoodEntity;
import in.bushansirgur.foodiesapi.io.FoodRequest;
import in.bushansirgur.foodiesapi.io.FoodResponse;
import in.bushansirgur.foodiesapi.repository.FoodRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.gridfs.GridFsTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Criteria;

@Service
public class FoodServiceImpl implements FoodService {
    private static final Map<String, String> IMAGE_TYPES = Map.of(
            "image/jpeg", ".jpg", "image/png", ".png", "image/webp", ".webp", "image/gif", ".gif");
    private final FoodRepository foodRepository;
    private final Path uploadDirectory;
    @Autowired
    private GridFsTemplate gridFs;
    @Value("${app.image-storage:local}")
    private String imageStorage = "local";

    public FoodServiceImpl(FoodRepository foodRepository, @Value("${app.upload-dir:uploads}") String uploadDir) {
        this.foodRepository = foodRepository;
        this.uploadDirectory = Path.of(uploadDir).toAbsolutePath().normalize();
    }

    @Override
    public String uploadFile(MultipartFile file) {
        String extension = file.getContentType() == null ? null : IMAGE_TYPES.get(file.getContentType());
        if (file.isEmpty() || extension == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Upload a JPEG, PNG, WebP or GIF image");
        }
        String filename = UUID.randomUUID() + extension;
        try {
            if ("mongodb".equals(imageStorage)) {
                try (var input = file.getInputStream()) {
                    gridFs.store(input, filename, file.getContentType());
                }
                return "/uploads/" + filename;
            }
            Files.createDirectories(uploadDirectory);
            try (var input = file.getInputStream()) {
                Files.copy(input, uploadDirectory.resolve(filename));
            }
            return "/uploads/" + filename;
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Unable to save the image", ex);
        }
    }

    @Override
    public FoodResponse addFood(FoodRequest request, MultipartFile file) {
        if (request == null || request.getName() == null || request.getName().isBlank()
                || request.getDescription() == null || request.getDescription().isBlank()
                || request.getCategory() == null || request.getCategory().isBlank()
                || !Double.isFinite(request.getPrice()) || request.getPrice() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name, description, category and a positive price are required");
        }
        String imageUrl = uploadFile(file);
        FoodEntity entity = FoodEntity.builder().name(request.getName().trim())
                .description(request.getDescription().trim()).category(request.getCategory().trim())
                .price(request.getPrice()).imageUrl(imageUrl).build();
        try {
            return convertToResponse(foodRepository.save(entity));
        } catch (RuntimeException ex) {
            deleteFile(imageUrl.substring(imageUrl.lastIndexOf('/') + 1));
            throw ex;
        }
    }

    @Override
    public List<FoodResponse> readFoods() {
        return foodRepository.findAll().stream().map(this::convertToResponse).toList();
    }

    @Override
    public FoodResponse readFood(String id) {
        return convertToResponse(foodRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Food not found")));
    }

    @Override
    public boolean deleteFile(String filename) {
        Path file = uploadDirectory.resolve(filename).normalize();
        if (!file.getParent().equals(uploadDirectory)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid image filename");
        }
        if ("mongodb".equals(imageStorage)) {
            gridFs.delete(Query.query(Criteria.where("filename").is(filename)));
            return true;
        }
        try {
            Files.deleteIfExists(file);
            return true;
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Unable to delete the image", ex);
        }
    }

    @Override
    public void deleteFood(String id) {
        FoodResponse food = readFood(id);
        // Existing remote image URLs are retained; local deletions never contact AWS.
        if (food.getImageUrl() != null && food.getImageUrl().startsWith("/uploads/")) {
            deleteFile(food.getImageUrl().substring("/uploads/".length()));
        }
        foodRepository.deleteById(id);
    }

    private FoodResponse convertToResponse(FoodEntity entity) {
        return FoodResponse.builder().id(entity.getId()).name(entity.getName())
                .description(entity.getDescription()).category(entity.getCategory())
                .price(entity.getPrice()).imageUrl(entity.getImageUrl()).build();
    }
}
