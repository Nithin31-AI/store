from django.urls import path
from . import views

urlpatterns = [

    # ─── CUSTOMER APIs ───────────────────────
    path('cart/', views.get_cart),
    path('cart/add/', views.add_to_cart),
    path('cart/update/', views.update_cart),
    path('orders/', views.get_orders),
    path('reorder/', views.reorder),
    path('profile/', views.get_profile),

    # ─── STORE APIs ──────────────────────────
    path('store/dashboard/<int:id>/', views.store_dashboard_api),
    path('store/orders/<int:id>/', views.store_orders),
    path('store/stock-data/<int:id>/', views.stock_alerts),
    path('store/add-product/', views.add_product),
    path('store/delete-product/<int:id>/', views.delete_product),
    path('store/update-product/<int:id>/', views.update_product),
    path('store/update-order/', views.update_order_status),
    path('store/account/<int:id>/', views.update_store_details),

    # ─── FRONTEND PAGES (CUSTOMER) ──────────
    path('', views.login_page, name="root"),
    path('login/', views.login_page, name="login"),
    path('home/', views.customer_home, name="home"),
    path('cart-page/', views.customer_cart, name="cart"),
    path('account/', views.customer_account, name="account"),
    path('reorder-page/', views.customer_reorder, name="reorder"),

    # ─── STORE FRONTEND PAGES ───────────────
    path('store/dashboard-page/', views.store_dashboard_page),
    path('store/orders-page/', views.store_orders_page),
    path('store/stock-page/', views.store_stock_page),
    path('store/account-page/', views.store_account_page),
]