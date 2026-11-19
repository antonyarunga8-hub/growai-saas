class IdeaModel {
  final String title;
  final String description;
  final String format;

  IdeaModel({
    required this.title,
    required this.description,
    required this.format,
  });

  factory IdeaModel.fromJson(Map<String, dynamic> json) {
    return IdeaModel(
      title: json['title']?.toString() ?? '',
      description: json['description']?.toString() ?? json['desc']?.toString() ?? '',
      format: json['format']?.toString() ?? 'Reel / Short',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'title': title,
      'description': description,
      'format': format,
    };
  }
}
