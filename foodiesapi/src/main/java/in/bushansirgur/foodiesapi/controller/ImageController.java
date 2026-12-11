package in.bushansirgur.foodiesapi.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.Resource;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.gridfs.GridFsTemplate;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import java.util.concurrent.TimeUnit;

@RestController
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.image-storage", havingValue = "mongodb")
public class ImageController {
    private final GridFsTemplate gridFs;

    @GetMapping("/uploads/{filename}")
    public ResponseEntity<Resource> image(@PathVariable String filename) {
        if (!filename.matches("[a-f0-9-]+\\.(png|jpg|webp|gif)")) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Image not found");
        }
        var file = gridFs.findOne(Query.query(Criteria.where("filename").is(filename)));
        if (file == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Image not found");
        String type = filename.endsWith(".png") ? "image/png" : filename.endsWith(".jpg") ? "image/jpeg"
                : filename.endsWith(".webp") ? "image/webp" : "image/gif";
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(type))
                .cacheControl(CacheControl.maxAge(1, TimeUnit.DAYS)).body(gridFs.getResource(file));
    }
}
