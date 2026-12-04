from django.core.cache import cache

VOCAB_CACHE_VERSION_KEY = 'kiwi_vocab_cache_version'
VOCAB_CACHE_TIMEOUT = 86400  # 24 hours; invalidated immediately on any lexicon mutation


def get_vocab_cache_version():
    """Return the current monotonic cache version integer for vocabulary payloads."""
    version = cache.get(VOCAB_CACHE_VERSION_KEY)
    if version is None:
        cache.add(VOCAB_CACHE_VERSION_KEY, 1, timeout=None)
        version = cache.get(VOCAB_CACHE_VERSION_KEY) or 1
    return int(version)


def bump_vocab_cache_version(**kwargs):
    """Invalidate all cached vocabulary payloads and daily decks by incrementing the version."""
    try:
        cache.incr(VOCAB_CACHE_VERSION_KEY)
    except ValueError:
        current = cache.get(VOCAB_CACHE_VERSION_KEY) or 1
        cache.set(VOCAB_CACHE_VERSION_KEY, int(current) + 1, timeout=None)


def get_vocab_cache_key(namespace, include_unpublished=False, suffix=''):
    """Build a versioned cache key for a vocabulary endpoint payload."""
    version = get_vocab_cache_version()
    pub_flag = 1 if include_unpublished else 0
    if suffix:
        return f"kiwi_vocab_{namespace}_v{version}_{pub_flag}_{suffix}"
    return f"kiwi_vocab_{namespace}_v{version}_{pub_flag}"
