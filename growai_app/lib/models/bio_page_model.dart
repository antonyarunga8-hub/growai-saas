class BioLink {
  final String title;
  final String url;
  final String emoji;

  BioLink({
    required this.title,
    required this.url,
    this.emoji = '🔗',
  });

  factory BioLink.fromJson(Map<String, dynamic> json) {
    return BioLink(
      title: json['title']?.toString() ?? '',
      url: json['url']?.toString() ?? '',
      emoji: json['emoji']?.toString() ?? '🔗',
    );
  }

  Map<String, dynamic> toJson() => {
        'title': title,
        'url': url,
        'emoji': emoji,
      };
}

class BioPageModel {
  final String username;
  final String displayName;
  final String bio;
  final List<BioLink> links;

  BioPageModel({
    required this.username,
    required this.displayName,
    required this.bio,
    required this.links,
  });

  factory BioPageModel.fromJson(Map<String, dynamic> json) {
    return BioPageModel(
      username: json['username']?.toString() ?? '',
      displayName: json['displayName']?.toString() ?? json['name']?.toString() ?? '',
      bio: json['bio']?.toString() ?? '',
      links: (json['links'] as List<dynamic>?)
              ?.map((e) => BioLink.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
    );
  }

  Map<String, dynamic> toJson() => {
        'username': username,
        'displayName': displayName,
        'bio': bio,
        'links': links.map((e) => e.toJson()).toList(),
      };
}
