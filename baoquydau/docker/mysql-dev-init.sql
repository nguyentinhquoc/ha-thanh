-- Chỉ dùng cho máy dev (docker-compose.dev.yml), KHÔNG dùng trên VPS.
-- DB riêng cho test e2e (bị xoá sạch mỗi lần chạy test)
CREATE DATABASE IF NOT EXISTS hathanh_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
-- `prisma migrate dev` cần quyền tạo/xoá shadow database tạm thời
GRANT ALL PRIVILEGES ON *.* TO 'hathanh'@'%';
FLUSH PRIVILEGES;
