from django.db import transaction
from rest_framework import serializers
from .models import Root, VocabularyWord


def serialize_root_simple(root):
    """Serialize a Root model instance to a plain dictionary without DRF field overhead."""
    if root is None:
        return None
    return {
        'id': root.id,
        'morpheme': root.morpheme,
        'language': root.language,
        'core_meaning': root.core_meaning,
        'mnemonic': root.mnemonic,
        'thematic_cluster': root.thematic_cluster,
        'sat_tier': root.sat_tier,
    }


def _get_cached_root_dict(root, root_cache):
    """Return a cached plain-dict representation for a Root instance."""
    if root is None:
        return None
    if root_cache is not None:
        cached = root_cache.get(root.id)
        if cached is None:
            cached = serialize_root_simple(root)
            root_cache[root.id] = cached
        return cached
    return serialize_root_simple(root)


def serialize_word_payload(word, root_cache=None, include_root_details=True):
    """
    Serialize a VocabularyWord instance to a plain dictionary.
    When include_root_details is False, omits redundant nested *_details objects
    for normalized catalog payloads.
    """
    if not include_root_details:
        return {
            'id': word.id,
            'word': word.word,
            'root': word.root_id,
            'roots': word.get_ordered_root_ids(),
            'prefix': word.prefix,
            'prefix_root': word.prefix_root_id,
            'suffix': word.suffix,
            'suffix_root': word.suffix_root_id,
            'definition': word.definition,
            'sat_sentence': word.sat_sentence,
            'connotation': word.connotation,
            'pronunciation': word.pronunciation,
            'part_of_speech': word.part_of_speech,
            'mnemonic': word.mnemonic,
            'review': word.review,
            'is_published': word.is_published,
        }

    ordered_roots = word.get_ordered_roots()
    ordered_root_ids = [r.id for r in ordered_roots]
    roots_details = [_get_cached_root_dict(r, root_cache) for r in ordered_roots]

    if root_cache is not None and word.root_id in root_cache:
        root_details = root_cache[word.root_id]
    else:
        root_details = _get_cached_root_dict(word.root, root_cache) if word.root_id else None

    if word.prefix_root_id:
        if root_cache is not None and word.prefix_root_id in root_cache:
            prefix_root_details = root_cache[word.prefix_root_id]
        else:
            prefix_root_details = _get_cached_root_dict(word.prefix_root, root_cache)
    else:
        prefix_root_details = None

    if word.suffix_root_id:
        if root_cache is not None and word.suffix_root_id in root_cache:
            suffix_root_details = root_cache[word.suffix_root_id]
        else:
            suffix_root_details = _get_cached_root_dict(word.suffix_root, root_cache)
    else:
        suffix_root_details = None

    return {
        'id': word.id,
        'word': word.word,
        'root': word.root_id,
        'root_details': root_details,
        'roots': ordered_root_ids,
        'roots_details': roots_details,
        'prefix': word.prefix,
        'prefix_root': word.prefix_root_id,
        'prefix_root_details': prefix_root_details,
        'suffix': word.suffix,
        'suffix_root': word.suffix_root_id,
        'suffix_root_details': suffix_root_details,
        'definition': word.definition,
        'sat_sentence': word.sat_sentence,
        'connotation': word.connotation,
        'pronunciation': word.pronunciation,
        'part_of_speech': word.part_of_speech,
        'mnemonic': word.mnemonic,
        'review': word.review,
        'is_published': word.is_published,
    }


def serialize_words_list(words, include_root_details=True):
    """Fast bulk serialization for a sequence of VocabularyWord instances."""
    root_cache = {} if include_root_details else None
    return [
        serialize_word_payload(w, root_cache=root_cache, include_root_details=include_root_details)
        for w in words
    ]


def serialize_roots_list(roots):
    """Fast bulk serialization for Root instances with nested words sharing a root cache."""
    root_cache = {r.id: serialize_root_simple(r) for r in roots}
    serialized_roots = []
    for r in roots:
        root_dict = dict(root_cache[r.id])
        root_dict['words'] = [
            serialize_word_payload(w, root_cache=root_cache, include_root_details=True)
            for w in r.words.all()
        ]
        serialized_roots.append(root_dict)
    return serialized_roots


class RootSimpleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Root
        fields = [
            'id', 'morpheme', 'language', 'core_meaning', 'mnemonic',
            'thematic_cluster', 'sat_tier'
        ]


class OrderedRootIDListField(serializers.ListField):
    """Writable list of Root IDs preserving WordRoot ordering."""

    def get_attribute(self, instance):
        return instance.get_ordered_roots()


class VocabularyWordSimpleSerializer(serializers.ModelSerializer):
    root_details = RootSimpleSerializer(source='root', read_only=True)
    roots = OrderedRootIDListField(
        child=serializers.PrimaryKeyRelatedField(read_only=True),
        read_only=True,
    )
    roots_details = serializers.SerializerMethodField()
    prefix_root_details = RootSimpleSerializer(source='prefix_root', read_only=True)
    suffix_root_details = RootSimpleSerializer(source='suffix_root', read_only=True)

    class Meta:
        model = VocabularyWord
        fields = [
            'id', 'word', 'root', 'root_details', 'roots', 'roots_details',
            'prefix', 'prefix_root', 'prefix_root_details',
            'suffix', 'suffix_root', 'suffix_root_details',
            'definition', 'sat_sentence', 'connotation', 'pronunciation',
            'part_of_speech', 'mnemonic', 'review', 'is_published'
        ]

    def get_roots_details(self, obj):
        return [serialize_root_simple(r) for r in obj.get_ordered_roots()]

    def to_representation(self, instance):
        if isinstance(instance, VocabularyWord):
            return serialize_word_payload(instance, include_root_details=True)
        return super().to_representation(instance)


class RootSerializer(serializers.ModelSerializer):
    words = VocabularyWordSimpleSerializer(many=True, read_only=True)

    class Meta:
        model = Root
        fields = [
            'id', 'morpheme', 'language', 'core_meaning', 'mnemonic',
            'thematic_cluster', 'sat_tier', 'words'
        ]


class VocabularyWordSerializer(serializers.ModelSerializer):
    root = serializers.PrimaryKeyRelatedField(
        queryset=Root.objects.all(),
        required=False,
    )
    root_details = RootSimpleSerializer(source='root', read_only=True)
    roots = OrderedRootIDListField(
        child=serializers.PrimaryKeyRelatedField(queryset=Root.objects.all()),
        required=False,
    )
    roots_details = serializers.SerializerMethodField()
    prefix_root = serializers.PrimaryKeyRelatedField(
        queryset=Root.objects.all(),
        allow_null=True,
        required=False,
    )
    prefix_root_details = RootSimpleSerializer(source='prefix_root', read_only=True)
    suffix_root = serializers.PrimaryKeyRelatedField(
        queryset=Root.objects.all(),
        allow_null=True,
        required=False,
    )
    suffix_root_details = RootSimpleSerializer(source='suffix_root', read_only=True)

    class Meta:
        model = VocabularyWord
        fields = [
            'id', 'word', 'root', 'root_details', 'roots', 'roots_details',
            'prefix', 'prefix_root', 'prefix_root_details',
            'suffix', 'suffix_root', 'suffix_root_details',
            'definition', 'sat_sentence', 'connotation', 'pronunciation',
            'part_of_speech', 'mnemonic', 'review', 'is_published'
        ]

    def get_roots_details(self, obj):
        return [serialize_root_simple(r) for r in obj.get_ordered_roots()]

    def to_representation(self, instance):
        if isinstance(instance, VocabularyWord):
            return serialize_word_payload(instance, include_root_details=True)
        return super().to_representation(instance)

    @staticmethod
    def _dedupe_roots(root_list):
        deduped = []
        seen_ids = set()
        for r in root_list:
            if r and r.id not in seen_ids:
                seen_ids.add(r.id)
                deduped.append(r)
        return deduped

    def validate(self, attrs):
        ordered_roots = attrs.get('roots')
        if ordered_roots is not None:
            deduped = self._dedupe_roots(ordered_roots)
            if not deduped:
                raise serializers.ValidationError({'roots': 'A vocabulary word must have at least one root.'})
            attrs['roots'] = deduped
        elif self.instance is None and not attrs.get('root'):
            raise serializers.ValidationError({'roots': 'At least one root is required.'})
        return attrs

    def create(self, validated_data):
        with transaction.atomic():
            ordered_roots = validated_data.pop('roots', None)
            if ordered_roots:
                validated_data['root'] = ordered_roots[0]
            elif validated_data.get('root'):
                ordered_roots = [validated_data['root']]
            instance = super().create(validated_data)
            if ordered_roots:
                instance.set_ordered_roots(ordered_roots)
            return instance

    def update(self, instance, validated_data):
        with transaction.atomic():
            ordered_roots = validated_data.pop('roots', None)
            if ordered_roots is not None:
                validated_data['root'] = ordered_roots[0]
            elif 'root' in validated_data and validated_data['root'] is not None:
                existing = instance.get_ordered_roots()
                new_primary = validated_data['root']
                ordered_roots = [new_primary] + [r for r in existing if r.id != new_primary.id]
            instance = super().update(instance, validated_data)
            if ordered_roots is not None:
                instance.set_ordered_roots(ordered_roots)
            return instance
