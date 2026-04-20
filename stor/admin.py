from django.contrib import admin
from .models import (
    Customer,
    CustomerProfile,
    Store,
    Employee,
    Product,
    Order,
    OrderItem,
    Cart,
    CartItem,
)

admin.site.register(Customer)
admin.site.register(CustomerProfile)
admin.site.register(Store)
admin.site.register(Employee)
admin.site.register(Product)
admin.site.register(Order)
admin.site.register(OrderItem)
admin.site.register(Cart)
admin.site.register(CartItem)