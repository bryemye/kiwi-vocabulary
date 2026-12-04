from django.apps import AppConfig


class KiwiVocabConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'kiwi_vocab'
    verbose_name = 'Kiwi Vocabulary Product'

    def ready(self):
        from django.db.models.signals import post_save, post_delete
        from .cache_utils import bump_vocab_cache_version
        from .models import Root, VocabularyWord, WordRoot

        for model_cls in (Root, VocabularyWord, WordRoot):
            post_save.connect(
                _invalidate_vocab_cache_on_change,
                sender=model_cls,
                dispatch_uid=f"kiwi_vocab_invalidate_save_{model_cls.__name__}",
            )
            post_delete.connect(
                _invalidate_vocab_cache_on_change,
                sender=model_cls,
                dispatch_uid=f"kiwi_vocab_invalidate_delete_{model_cls.__name__}",
            )


def _invalidate_vocab_cache_on_change(sender, **kwargs):
    from .cache_utils import bump_vocab_cache_version
    bump_vocab_cache_version()
