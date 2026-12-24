package env.service.app.util;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.servlet.HandlerInterceptor;

@Slf4j
public class InterceptorUtilsLogging implements HandlerInterceptor {

  private String getMemoryUsage() {
    final Runtime runtime = Runtime.getRuntime();

    final long totalMemory = runtime.totalMemory();
    final long freeMemory = runtime.freeMemory();
    final long usedMemory = totalMemory - freeMemory;
    final long maxMemory = runtime.maxMemory();

    return String.format(
        "HeapUsed=[%d MB], HeapTotal=[%d MB], HeapMax=[%d MB]",
        usedMemory / (1024 * 1024), totalMemory / (1024 * 1024), maxMemory / (1024 * 1024));
  }

  @Override
  public boolean preHandle(
      final HttpServletRequest request, final HttpServletResponse response, final Object handler) {
    request.setAttribute("startTime", System.currentTimeMillis());
    log.info(
        "Receiving [{}] [{}] [{}]", request.getMethod(), request.getRequestURI(), getMemoryUsage());
    return true;
  }

  @Override
  public void afterCompletion(
      final HttpServletRequest request,
      final HttpServletResponse response,
      final Object handler,
      final Exception ex) {
    final long duration = System.currentTimeMillis() - (Long) request.getAttribute("startTime");
    log.info(
        "Returning [{}] [{}] [{}] AFTER [{}ms] [{}]",
        request.getMethod(),
        request.getRequestURI(),
        response.getStatus(),
        duration,
        getMemoryUsage());
  }
}
