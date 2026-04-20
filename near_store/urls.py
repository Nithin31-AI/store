from django.contrib import admin
from django.urls import path, include
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from stor import views

urlpatterns = [
    path('admin/', admin.site.urls),

    # JWT
    path('api/token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),

    # Auth APIs
    path('api/register/', views.register_customer),
    path('api/login/', views.login_customer),
    path('api/store/register/', views.register_store),

    # Other APIs + pages
    path('api/', include('stor.urls')),
    path('', include('stor.urls')),
]