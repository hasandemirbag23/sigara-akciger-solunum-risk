Gercek modeli yerelde üretmek icin:

1) Python bagimliliklarini kur:
`pip install -r server/requirements.txt`

2) PDF akisina gore modeli egit:
`npm run train-models`

3) Bu komut su dosyalari uretir:
- `server/models/random_forest_model.pkl`
- `server/models/xgboost_model.pkl`
- `server/models/scaler.pkl`

Model servisini calistirmak icin:

4) `npm run model-api`
5) `npm run api`

Mobil uygulama `POST /tahmin` endpointine devam eder.

Alternatif (Colab'dan indirip koymak istersen):

1) Colab'dan su dosyalari indir:
- random_forest_model.pkl
- xgboost_model.pkl
- scaler.pkl

2) Bu dosyalari `server/models/` klasorune koy.

3) Python bagimliliklarini kur:
`pip install -r server/requirements.txt`

4) `npm run model-api`
5) `npm run api`
