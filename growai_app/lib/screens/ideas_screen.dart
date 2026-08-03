import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

class IdeasScreen extends StatefulWidget {
  const IdeasScreen({super.key});

  @override
  State<IdeasScreen> createState() => _IdeasScreenState();
}

class _IdeasScreenState extends State<IdeasScreen> {
  final _nicheController = TextEditingController();
  bool _isLoading = false;
  List<Map<String, String>> _ideas = [];

  void _generateIdeas() async {
    if (_nicheController.text.isEmpty) return;
    setState(() => _isLoading = true);
    await Future.delayed(const Duration(seconds: 2));
    setState(() {
      _isLoading = false;
      _ideas = List.generate(5, (index) => {
        'title': 'Viral Idea #${index + 1} for ${_nicheController.text}',
        'desc': 'Detailed breakdown on how to frame your video hook and call to action to boost engagement.',
        'format': index % 2 == 0 ? 'Reel / Short' : 'Carousel Post',
      });
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Content Ideas Generator')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            TextField(
              controller: _nicheController,
              decoration: const InputDecoration(
                labelText: 'Niche',
                hintText: 'e.g. Cooking, Personal Growth...',
              ),
            ),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              height: 48,
              child: ElevatedButton(
                onPressed: _isLoading ? null : _generateIdeas,
                style: ElevatedButton.styleFrom(backgroundColor: AppColors.amber),
                child: _isLoading
                    ? const CircularProgressIndicator(color: Colors.white)
                    : const Text('Generate 5 Content Ideas 💡', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.white)),
              ),
            ),
            const SizedBox(height: 20),
            Expanded(
              child: _ideas.isEmpty
                  ? const Center(child: Text('Enter your niche above to get viral content ideas.', style: TextStyle(color: AppColors.textMuted)))
                  : ListView.builder(
                      itemCount: _ideas.length,
                      itemBuilder: (context, index) {
                        final idea = _ideas[index];
                        return Card(
                          margin: const EdgeInsets.only(bottom: 12),
                          child: ListTile(
                            leading: CircleAvatar(
                              backgroundColor: AppColors.amber.withOpacity(0.2),
                              child: Text('${index + 1}', style: const TextStyle(color: AppColors.amber, fontWeight: FontWeight.bold)),
                            ),
                            title: Text(idea['title']!, style: const TextStyle(fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
                            subtitle: Text(idea['desc']!, style: const TextStyle(color: AppColors.textSecondary)),
                          ),
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }
}
