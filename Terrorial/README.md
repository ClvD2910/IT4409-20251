# Territorial.io Clone 🗺️

Một game chiến thuật nhiều người chơi theo thời gian thực, lấy cảm hứng từ Territorial.io.

## 🎮 Gameplay

- Mỗi người chơi bắt đầu với một vùng lãnh thổ nhỏ
- Click vào bản đồ để đặt mục tiêu mở rộng
- Lãnh thổ của bạn sẽ tự động mở rộng về phía mục tiêu
- Chiếm các vùng trung lập và đánh bại kẻ thù
- Trở thành đế chế lớn nhất để chiến thắng!

## 🛠️ Công nghệ sử dụng

### Backend
- **Node.js** - Runtime JavaScript
- **Express.js** - Web framework
- **Socket.io** - Real-time communication

### Frontend
- **HTML5 Canvas** - Render game
- **CSS3** - Styling với hiệu ứng hiện đại
- **JavaScript (ES6+)** - Game logic

## 📁 Cấu trúc dự án

```
Territorial/
├── backend/
│   └── server.js          # Server chính với Socket.io
├── frontend/
│   ├── index.html         # Trang HTML chính
│   ├── css/
│   │   └── style.css      # Styles cho game
│   ├── js/
│   │   ├── config.js      # Cấu hình game
│   │   ├── renderer.js    # Canvas rendering
│   │   ├── game.js        # Game logic chính
│   │   └── main.js        # Entry point
│   └── assets/            # Assets (nếu có)
├── package.json
└── README.md
```

## 🚀 Cài đặt và chạy

### Yêu cầu
- Node.js >= 16.0.0
- npm hoặc yarn

### Bước 1: Cài đặt dependencies

```bash
npm install
```

### Bước 2: Chạy server

```bash
# Production mode
npm start

# Development mode (auto-reload)
npm run dev
```

### Bước 3: Truy cập game

Mở trình duyệt và truy cập: `http://localhost:3000`

## 🎯 Cách chơi

| Action | Control |
|--------|---------|
| Đặt mục tiêu mở rộng | Click chuột trái |
| Di chuyển camera | WASD / Phím mũi tên / Kéo chuột phải |
| Zoom in/out | Scroll chuột / Phím +/- |
| Chat | Enter để focus, Enter để gửi |
| Quay về spawn | Nút ⌖ |

## 🔧 Cấu hình

Chỉnh sửa các thông số trong `backend/server.js`:

```javascript
const CONFIG = {
    MAP_WIDTH: 100,        // Chiều rộng bản đồ (cells)
    MAP_HEIGHT: 60,        // Chiều cao bản đồ (cells)
    TICK_RATE: 100,        // ms giữa các update
    EXPANSION_RATE: 0.5,   // Tốc độ mở rộng
    MAX_PLAYERS: 20,       // Số người chơi tối đa
};
```

## 📡 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Serve frontend |
| `/api/status` | GET | Server status |
| `/api/leaderboard` | GET | Bảng xếp hạng |

## 🔌 Socket Events

### Client -> Server
- `join` - Tham gia game
- `setTarget` - Đặt mục tiêu mở rộng
- `respawn` - Hồi sinh
- `chat` - Gửi tin nhắn chat

### Server -> Client
- `gameState` - Trạng thái game
- `joined` - Xác nhận tham gia
- `playerJoined` - Người chơi mới
- `playerLeft` - Người chơi rời
- `eliminated` - Bị loại
- `chat` - Tin nhắn chat

## 🤝 Đóng góp

1. Fork repository
2. Tạo branch mới (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Mở Pull Request

## 📝 License

MIT License - xem file [LICENSE](LICENSE) để biết thêm chi tiết.

## 🙏 Credits

- Lấy cảm hứng từ [Territorial.io](https://territorial.io)
- Font: Orbitron, Roboto (Google Fonts)
