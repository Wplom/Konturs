from django.urls import path

from . import catalog_views

urlpatterns = [
    path("", catalog_views.regions_list, name="regions-list"),
    path("<slug:region_id>/", catalog_views.region_detail, name="region-detail"),
    path("<slug:region_id>/local-map/", catalog_views.local_map, name="region-local-map"),
]
