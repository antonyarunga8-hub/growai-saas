class ScheduledPostModel {
  final String? id;
  final String content;
  final String platform;
  final String scheduledAt;
  final String status;
  final String? hashtags;

  ScheduledPostModel({
    this.id,
    required this.content,
    required this.platform,
    required this.scheduledAt,
    this.status = 'Scheduled',
    this.hashtags,
  });

  factory ScheduledPostModel.fromJson(Map<String, dynamic> json) {
    return ScheduledPostModel(
      id: json['id']?.toString(),
      content: json['content']?.toString() ?? '',
      platform: json['platform']?.toString() ?? 'Instagram',
      scheduledAt: json['scheduledAt']?.toString() ?? json['date']?.toString() ?? '',
      status: json['status']?.toString() ?? 'Scheduled',
      hashtags: json['hashtags']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        if (id != null) 'id': id,
        'content': content,
        'platform': platform,
        'scheduledAt': scheduledAt,
        'status': status,
        if (hashtags != null) 'hashtags': hashtags,
      };
}
