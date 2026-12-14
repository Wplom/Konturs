from django import forms

from .models import Region, RegionAssociations


class RegionForm(forms.ModelForm):
    flag = forms.RegexField(
        regex=r"\Aflags/[a-zA-Z0-9_-]+\.(?:svg|webp|png|jpe?g)\Z",
        required=False,
        max_length=255,
        error_messages={"invalid": "Укажите путь к существующему файлу, например flags/ru-ce.webp."},
    )
    association_contour = forms.CharField(required=False)
    association_flag = forms.CharField(required=False)
    association_capital = forms.CharField(required=False)

    class Meta:
        model = Region
        fields = ("name", "capital", "flag", "flag_source")

    def save_associations(self):
        texts = {
            "contour": self.cleaned_data["association_contour"],
            "flag": self.cleaned_data["association_flag"],
            "capital": self.cleaned_data["association_capital"],
        }
        if any(texts.values()):
            RegionAssociations.objects.update_or_create(region=self.instance, defaults=texts)
        else:
            RegionAssociations.objects.filter(region=self.instance).delete()


class RegionCreateForm(RegionForm):
    id = forms.RegexField(
        regex=r"\A[a-z][a-z0-9-]*\Z",
        max_length=50,
        error_messages={"invalid": "Введите код строчными латинскими буквами, цифрами и дефисами."},
    )

    class Meta(RegionForm.Meta):
        fields = ("id", *RegionForm.Meta.fields)


class PermissionChoiceField(forms.ModelMultipleChoiceField):
    action_labels = {
        "add": "Добавление",
        "change": "Изменение",
        "delete": "Удаление",
        "view": "Просмотр",
    }

    def label_from_instance(self, permission):
        model = permission.content_type.model_class()
        if model is None:
            return super().label_from_instance(permission)

        model_info = model._meta
        action, _, target = permission.codename.partition("_")
        label = self.action_labels.get(action) if target == model_info.model_name else None
        description = label or permission.name
        return f"{model_info.app_config.verbose_name} | {model_info.verbose_name} | {description}"


class LocalMapImportForm(forms.Form):
    osm_id = forms.RegexField(
        regex=r"\A[1-9][0-9]*\Z",
        max_length=20,
        label="Номер отношения в OpenStreetMap",
        help_text="Например, 109877 для Чеченской Республики.",
        error_messages={"invalid": "Введите положительный номер отношения."},
    )
    citypopulation = forms.RegexField(
        regex=r"\A[a-z0-9][a-z0-9-]*\Z",
        max_length=80,
        required=False,
        label="Имя страницы CityPopulation",
        help_text="Последняя часть адреса страницы, например cecenija. Оставьте пустым для карты только с районами.",
        error_messages={"invalid": "Введите имя страницы латиницей, например cecenija."},
    )
    min_population = forms.IntegerField(
        min_value=1,
        max_value=2_147_483_647,
        required=False,
        label="Минимальная численность населения",
        help_text="Оставьте поле пустым для отбора до 10 крупнейших населённых пунктов.",
    )
    include_urban_settlements = forms.BooleanField(
        required=False,
        label="Включить посёлки городского типа",
    )
    include_uncovered_area = forms.BooleanField(
        required=False,
        label="Добавить территорию вне районов в общий контур",
        help_text="Отмечайте только после проверки, что эта территория не входит ни в один район.",
    )
