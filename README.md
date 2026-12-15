## Запуск в Docker

Запустите Docker Desktop. В PowerShell из корня проекта выполните:

```powershell
Copy-Item .\docker\settings.env.example .\docker\settings.env
New-Item -ItemType Directory -Force .\docker\data | Out-Null
```

Заполните `KONTURY_DB_PASSWORD` и `KONTURY_DJANGO_SECRET_KEY` двумя
случайными значениями. Для локальных карт укажите ключ JavaScript API
Яндекс Карт в `VITE_YMAPS_API_KEY`.

Чтобы перенести подготовленный каталог и карты, положите файл
`catalog.json.gz` в `docker/data/` перед первым запуском. Экспорт можно
создать на компьютере с исходной базой данных:

```powershell
& .\backend\.venv\Scripts\python.exe -X utf8 .\backend\manage.py dumpdata training.region training.regionassociations training.localmapdata --output .\docker\data\catalog.json.gz
```

Соберите и запустите приложение:

```powershell
docker compose --env-file docker/settings.env up --build --wait
```

Сайт доступен по адресу http://localhost:8080, админка —
по адресу http://localhost:8080/admin/.

Для остановки выполните:

```powershell
docker compose --env-file docker/settings.env down
```

PostgreSQL хранит данные в томе `postgres_data` между запусками.