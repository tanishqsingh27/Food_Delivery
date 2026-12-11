package in.bushansirgur.foodiesapi;

import in.bushansirgur.foodiesapi.repository.FoodRepository;
import in.bushansirgur.foodiesapi.service.FoodServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.ArgumentMatchers.*;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.data.mongodb.gridfs.GridFsTemplate;
import org.springframework.data.mongodb.core.query.Query;

class LocalFoodStorageTests {
    @TempDir Path directory;

    @Test
    void cloudUploadsUseMongoInsteadOfEphemeralDisk() throws Exception {
        var gridFs = mock(GridFsTemplate.class);
        var service = new FoodServiceImpl(mock(FoodRepository.class), directory.toString());
        ReflectionTestUtils.setField(service, "gridFs", gridFs);
        ReflectionTestUtils.setField(service, "imageStorage", "mongodb");
        var url = service.uploadFile(new MockMultipartFile("file", "photo.png", "image/png", new byte[]{1, 2, 3}));
        String filename = url.substring("/uploads/".length());
        verify(gridFs).store(any(java.io.InputStream.class), eq(filename), eq("image/png"));
        assertFalse(Files.exists(directory.resolve(filename)));
        service.deleteFile(filename);
        verify(gridFs).delete(any(Query.class));
    }

    @Test
    void uploadAndDeleteWorkWithoutAws() throws Exception {
        FoodServiceImpl service = new FoodServiceImpl(mock(FoodRepository.class), directory.toString());
        byte[] bytes = {1, 2, 3};
        String url = service.uploadFile(new MockMultipartFile("file", "../../photo.png", "image/png", bytes));
        assertTrue(url.startsWith("/uploads/"));
        Path file = directory.resolve(url.substring("/uploads/".length()));
        assertArrayEquals(bytes, Files.readAllBytes(file));
        assertTrue(service.deleteFile(file.getFileName().toString()));
        assertFalse(Files.exists(file));
    }

    @Test
    void rejectUnsupportedUploadsAndPathTraversal() {
        FoodServiceImpl service = new FoodServiceImpl(mock(FoodRepository.class), directory.toString());
        assertThrows(ResponseStatusException.class,
                () -> service.uploadFile(new MockMultipartFile("file", "script.html", "text/html", new byte[]{1})));
        assertThrows(ResponseStatusException.class, () -> service.deleteFile("../outside.png"));
    }
}
