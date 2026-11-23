import { PrismaMariaDb } from '@prisma/adapter-mariadb';

/**
 * Driver adapter cho MySQL 8 (gói @prisma/adapter-mariadb dùng được cho cả MySQL và MariaDB).
 * DATABASE_URL dạng mysql://user:mật_khẩu@host:3306/tên_db
 */
export function createDbAdapter(databaseUrl: string, connectionLimit = 10): PrismaMariaDb {
  const url = new URL(databaseUrl);
  if (url.protocol !== 'mysql:' && url.protocol !== 'mariadb:') {
    throw new Error('DATABASE_URL phải có dạng mysql://user:mật_khẩu@host:3306/tên_db');
  }
  return new PrismaMariaDb({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.replace(/^\//, '')),
    connectionLimit,
    // MySQL 8 dùng caching_sha2_password: cần cho phép lấy public key khi không bật SSL (kết nối trong mạng Docker)
    allowPublicKeyRetrieval: true,
    // Mọi thời điểm lưu theo UTC, kể cả giá trị mặc định CURRENT_TIMESTAMP, dù server MySQL đặt múi giờ nào
    initSql: "SET time_zone = '+00:00'",
  });
}
