# Lumber Empire 3D: Open World PC Edition

Tựa game 3D Thế Giới Mở trên trình duyệt PC (Three.js + WebGL + Vite) kết hợp trọn vẹn cơ chế **Lái Máy Cày Lưỡi Cưa Khai Thác Rừng Mở** (*Idle Lumber Tycoon*) và **Quản Lý Dây Chuyền Xưởng Gỗ Tự Động** (*Idle Lumber Empire*).

## Tính năng nổi bật
- **Thế giới mở 3D (`280m × 280m`)**: Thung lũng bao quanh bởi 18 đỉnh núi tuyết, sông hồ động, 2 cây cầu gỗ kết nối 4 quần xã rừng (*Thông Xanh*, *Đồi Sồi Mùa Thu*, *Đỉnh Tùng Đỏ*, *Bán Đảo Hoàng Kim*).
- **3 Chế độ Camera chuẩn PC**:
  - `Tab` — **Lái Máy Cày 3D** (Góc nhìn thứ 3 / nhấn `C` đổi góc nhìn Cabin lái xe, `Shift` đốt Turbo Nitro).
  - `F` — **Đi Bộ Quản Đốc** (Đi bộ tự do quanh nhà máy & thị trấn, nhấn `E` tương tác trực tiếp với từng máy).
  - `Tab` — **Camera Chiến Thuật RTS 360°** (`WASD` trượt bản đồ, Chuột phải xoay 360° & nghiêng góc nhìn, Lăn chuột zoom).
- **Ánh sáng Ngày / Hoàng Hôn / Đêm (`L`)**: Shader bầu trời chuyển màu kèm đèn pha SpotLight thực tế trên máy cày, đèn đường và cửa sổ phát sáng ban đêm.
- **Dây chuyền Nhà máy 8 Trạm Máy & Quản Lý**: `Debarker 1-2` (tiến hóa cơ khí ở Lv.25), `Canting 1-2`, `Resawing 1-2`, `Sanding 1-2`, đội xe cẩu & 4 xe nâng, kho `PACKAGING`, hệ thống thẻ `Managers`, `Lumber Pass`, và khu quy hoạch biệt thự **Thị Trấn Gỗ (Lumber Town)**.

## Cài đặt & Chạy dự án

```bash
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:5173`.

## Đóng gói Production

```bash
npm run build
npm run preview
```
