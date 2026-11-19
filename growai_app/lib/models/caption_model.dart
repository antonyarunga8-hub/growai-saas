class CaptionModel {
  final String hook;
  final String caption;
  final String hashtags;
  final String? niche;
  final String? tone;
  final String? platform;

  CaptionModel({
    required this.hook,
    required this.caption,
    required this.hashtags,
    this.niche,
    this.tone,
    this.platform,
  });

  factory CaptionModel.fromJson(Map<String, dynamic> json) {
    return CaptionModel(
      hook: json['hook']?.toString() ?? '',
      caption: json['caption']?.toString() ?? '',
      hashtags: json['hashtags']?.toString() ?? '',
      niche: json['niche']?.toString(),
      tone: json['tone']?.toString(),
      platform: json['platform']?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'hook': hook,
      'caption': caption,
      'hashtags': hashtags,
      if (niche != null) 'niche': niche,
      if (tone != null) 'tone': tone,
      if (platform != null) 'platform': platform,
    };
  }
}
