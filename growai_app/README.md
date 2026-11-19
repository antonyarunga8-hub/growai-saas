# GrowAI Mobile App (Flutter) 📱

The cross-platform mobile application for **GrowAI – AI Social Media Growth & Monetization**, built with Flutter.

---

## 🎨 Design System
- **Dark Theme:** Zinc base (`#09090B`) matching the Web SaaS design tokens.
- **Accents:** Violet (`#7C3AED`), Rose (`#E11D48`), Amber (`#D97706`), Cyan (`#0891B2`), Pink (`#DB2777`), and Emerald (`#059669`).

---

## 🛠️ Features Included

1. ⚡ **Overview Dashboard**: High-level creator statistics and fast action shortcuts.
2. ✍️ **AI Caption Generator**: Generates viral hooks, multi-line captions, and hashtags.
3. 💡 **Content Ideas Engine**: Generates 10 viral video and post ideas tailored to your niche.
4. 📈 **AI Growth Strategy Engine**: Actionable milestones, weekly content mix, and shadowban warnings.
5. 📅 **Content Scheduler**: Calendar and queue management for scheduled social posts.
6. 💬 **AI Reply Templates**: Quick copy-paste replies for community engagement scenarios.
7. 🔗 **Bio Page Editor**: Manage monetization links, profile bio, and links preview.
8. 📊 **Analytics Dashboard**: Tracks generation history and audience engagement metrics.

---

## 📂 Architecture

```
growai_app/
├── lib/
│   ├── main.dart             # App entry point & theme initialization
│   ├── theme/
│   │   └── app_theme.dart    # Theme tokens (AppColors & AppTheme)
│   ├── models/               # Strongly typed data models
│   │   ├── caption_model.dart
│   │   ├── idea_model.dart
│   │   ├── growth_strategy_model.dart
│   │   ├── scheduled_post_model.dart
│   │   ├── reply_template_model.dart
│   │   └── bio_page_model.dart
│   ├── services/
│   │   └── api_service.dart  # HTTP API client connecting to backend
│   └── screens/              # Screen widgets for each tool
│       ├── login_screen.dart
│       ├── dashboard_screen.dart
│       ├── captions_screen.dart
│       ├── ideas_screen.dart
│       ├── growth_screen.dart
│       ├── scheduler_screen.dart
│       ├── replies_screen.dart
│       ├── bio_screen.dart
│       └── analytics_screen.dart
└── pubspec.yaml              # Dependencies & metadata
```

---

## 🚀 Getting Started

### 1. Prerequisites
- [Flutter SDK](https://flutter.dev/docs/get-started/install) (`>= 3.0.0`)
- Android Studio / Xcode for simulator testing

### 2. Install Dependencies
```bash
cd growai_app
flutter pub get
```

### 3. Generate Platform Runners (if running standalone)
```bash
flutter create --platforms=android,ios,web .
```

### 4. Configure Backend URL
In `lib/services/api_service.dart`, set the API URL:
- Local development: `http://localhost:3000/api` (or `http://10.0.2.2:3000/api` for Android Emulator)
- Production: `https://growai-saas-app.web.app/api`

### 5. Run the Application
```bash
flutter run
```
