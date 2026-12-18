package example.hr;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.chrome.ChromeOptions;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.Select;
import org.openqa.selenium.support.ui.WebDriverWait;

import static org.junit.jupiter.api.Assertions.assertEquals;

class LeaveSeleniumTest {
    @Test
    void filterToPendingRequests() {
        ChromeOptions options = new ChromeOptions().addArguments("--headless=new");
        WebDriver driver = new ChromeDriver(options);
        try {
            driver.get("http://127.0.0.1:8765/");
            WebDriverWait wait = new WebDriverWait(driver, Duration.ofSeconds(10));
            By rows = By.cssSelector("tbody tr");
            wait.until(ExpectedConditions.numberOfElementsToBe(rows, 3));
            new Select(driver.findElement(By.id("status"))).selectByVisibleText("Pending");
            wait.until(ExpectedConditions.numberOfElementsToBe(rows, 1));
            assertEquals("Ravi", driver.findElement(By.cssSelector("tbody td")).getText());
            assertEquals("1 request · 1 day", driver.findElement(By.id("summary")).getText());
        } finally {
            driver.quit();
        }
    }
}
