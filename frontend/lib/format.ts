// Giá lưu ở backend dưới dạng cent (1 VNĐ = 100 cent); hiển thị cho người dùng bằng VNĐ.
export function formatVnd(cents: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

export function toCents(vnd: number): number {
  return Math.round(vnd * 100);
}

export function toVnd(cents: number): number {
  return Math.round(cents / 100);
}
