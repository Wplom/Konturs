from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("training", "0002_trainingresult_submission_id_and_more"),
    ]

    operations = [
        migrations.CreateModel(
            name="LocalMapData",
            fields=[
                ("region_id", models.SlugField(primary_key=True, serialize=False)),
                ("boundary", models.JSONField()),
                ("districts", models.JSONField()),
                ("settlements", models.JSONField()),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
        ),
    ]