package example.hr;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import org.testng.annotations.DataProvider;
import org.testng.annotations.Test;

import static org.testng.Assert.assertEquals;

public class LeaveApiTest {
    @DataProvider(name = "statuses")
    public Object[][] statuses() {
        return new Object[][] {{"Approved", 200}, {"Pending", 200}, {"Unknown", 422}};
    }

    @Test(dataProvider = "statuses")
    public void validateStatusFilter(String status, int expected) throws Exception {
        URI url = URI.create("http://127.0.0.1:8765/api/leaves?status=" + status);
        HttpRequest request = HttpRequest.newBuilder(url)
            .timeout(Duration.ofSeconds(10)).GET().build();
        HttpResponse<String> response = HttpClient.newHttpClient()
            .send(request, HttpResponse.BodyHandlers.ofString());
        assertEquals(response.statusCode(), expected);
    }
}
