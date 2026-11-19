class ReplyTemplateModel {
  final String reply;
  final String tone;
  final String emoji;
  final String? scenario;
  final String? platform;

  ReplyTemplateModel({
    required this.reply,
    required this.tone,
    required this.emoji,
    this.scenario,
    this.platform,
  });

  factory ReplyTemplateModel.fromJson(Map<String, dynamic> json) {
    return ReplyTemplateModel(
      reply: json['reply']?.toString() ?? '',
      tone: json['tone']?.toString() ?? 'Friendly',
      emoji: json['emoji']?.toString() ?? '💬',
      scenario: json['scenario']?.toString(),
      platform: json['platform']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        'reply': reply,
        'tone': tone,
        'emoji': emoji,
        if (scenario != null) 'scenario': scenario,
        if (platform != null) 'platform': platform,
      };
}
