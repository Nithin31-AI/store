import json

from django.http import JsonResponse
from django.contrib.auth import authenticate
from django.views.decorators.csrf import csrf_exempt
from django.shortcuts import render

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from .models import (
    Customer,
    CustomerProfile,
    Store,
    Product,
    Order,
    OrderItem,
    Cart,
    CartItem,
)

# ─────────────────────────────────────────────
# AUTH
# ─────────────────────────────────────────────

@csrf_exempt
def register_customer(request):
    """Register a new customer and return a JWT token."""
    if request.method != "POST":
        return JsonResponse({"error": "POST required"}, status=405)

    try:
        data = json.loads(request.body)
    except Exception:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    if Customer.objects.filter(username=data['username']).exists():
        return JsonResponse({"error": "Username already taken"}, status=400)

    user = Customer.objects.create_user(
        username=data['username'],
        password=data['password'],
        email=data.get('email', ''),
    )
    CustomerProfile.objects.create(
        user=user,
        phone=data.get('phone', ''),
        address=data.get('address', ''),
    )

    refresh = RefreshToken.for_user(user)
    return JsonResponse({
        "message": "Registered successfully",
        "token": str(refresh.access_token),
        "refresh": str(refresh),
    })


@csrf_exempt
def login_customer(request):
    """Login and return JWT token."""
    if request.method != "POST":
        return JsonResponse({"error": "POST required"}, status=405)

    try:
        data = json.loads(request.body)
    except Exception:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    user = authenticate(username=data['username'], password=data['password'])
    if not user:
        return JsonResponse({"error": "Invalid credentials"}, status=401)

    refresh = RefreshToken.for_user(user)

    # Attach store_id if user owns a store
    store_id = None
    store = Store.objects.filter(owner_name=user.username).first()
    if store:
        store_id = store.id

    return JsonResponse({
        "message": "Login success",
        "token": str(refresh.access_token),
        "refresh": str(refresh),
        "user_id": user.id,
        "username": user.username,
        "store_id": store_id,
    })


@csrf_exempt
def register_store(request):
    """Register a new store (waits for admin approval)."""
    if request.method != "POST":
        return JsonResponse({"error": "POST required"}, status=405)

    try:
        data = json.loads(request.body)
    except Exception:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    if Store.objects.filter(email=data.get('email', '')).exists():
        return JsonResponse({"error": "A store with this email already exists"}, status=400)

    Store.objects.create(
        name=data['name'],
        owner_name=data['owner_name'],
        email=data['email'],
        phone=data['phone'],
        address=data['address'],
        is_approved=False,
    )
    return JsonResponse({"message": "Waiting for admin approval"})


# ─────────────────────────────────────────────
# CUSTOMER APIs (JWT required)
# ─────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_profile(request):
    user = request.user
    try:
        profile = CustomerProfile.objects.get(user=user)
        phone = profile.phone
        address = profile.address
    except CustomerProfile.DoesNotExist:
        phone = ''
        address = ''

    return Response({
        "name": user.username,
        "phone": phone,
        "email": user.email,
        "address": address,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_cart(request):
    user = request.user
    cart = Cart.objects.filter(customer=user).first()
    if not cart:
        return Response({"items": [], "total": 0})

    items = CartItem.objects.filter(cart=cart).select_related('product')
    data = []
    total = 0
    for item in items:
        subtotal = item.product.price * item.quantity
        total += subtotal
        data.append({
            "id": item.id,
            "name": item.product.name,
            "price": item.product.price,
            "quantity": item.quantity,
            "subtotal": subtotal,
        })
    return Response({"items": data, "total": total})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def add_to_cart(request):
    user = request.user
    product_id = request.data.get('product_id')
    qty = int(request.data.get('quantity', 1))

    try:
        product = Product.objects.get(id=product_id)
    except Product.DoesNotExist:
        return Response({"error": "Product not found"}, status=404)

    cart, _ = Cart.objects.get_or_create(customer=user)
    item, _ = CartItem.objects.get_or_create(
        cart=cart,
        product=product,
        defaults={'quantity': 0},
    )
    item.quantity += qty
    item.save()
    return Response({'message': 'Added to cart'})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def update_cart(request):
    item_id = request.data.get('item_id')
    change = int(request.data.get('change', 0))

    try:
        item = CartItem.objects.get(id=item_id)
    except CartItem.DoesNotExist:
        return Response({"error": "Item not found"}, status=404)

    item.quantity += change
    if item.quantity <= 0:
        item.delete()
    else:
        item.save()
    return Response({"message": "Cart updated"})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_orders(request):
    user = request.user
    orders = Order.objects.filter(customer=user).select_related('store').order_by('-created_at')
    data = []
    for order in orders:
        items = OrderItem.objects.filter(order=order).select_related('product')
        item_list = [
            {"name": i.product.name, "quantity": i.quantity, "price": i.product.price}
            for i in items
        ]
        data.append({
            "order_id": order.id,
            "store": order.store.name,
            "total": order.total_price,
            "status": order.status,
            "date": order.created_at.strftime("%d %b %Y"),
            "items": item_list,
        })
    return Response(data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def reorder(request):
    order_id = request.data.get('order_id')
    try:
        order = Order.objects.get(id=order_id, customer=request.user)
    except Order.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)

    new_order = Order.objects.create(
        customer=order.customer,
        store=order.store,
        total_price=order.total_price,
    )
    for i in OrderItem.objects.filter(order=order):
        OrderItem.objects.create(
            order=new_order,
            product=i.product,
            quantity=i.quantity,
        )

    return Response({'message': 'Reordered successfully', 'new_order_id': new_order.id})


# ─────────────────────────────────────────────
# STORE APIs
# ─────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([AllowAny])
def store_dashboard_api(request, id):
    try:
        store = Store.objects.get(id=id)
    except Store.DoesNotExist:
        return Response({"error": "Store not found"}, status=404)

    if not store.is_approved:
        return Response({"error": "Store not approved yet"}, status=403)

    products = Product.objects.filter(store=store)
    product_list = [
        {"id": p.id, "name": p.name, "price": p.price, "quantity": p.quantity}
        for p in products
    ]

    return Response({
        "store_id": store.id,
        "store": store.name,
        "owner_name": store.owner_name,
        "email": store.email,
        "phone": store.phone,
        "address": store.address,
        "products": product_list,
    })




@api_view(['GET'])
@permission_classes([AllowAny])
def store_orders(request, id):
    """Get pending orders for a store."""
    try:
        store = Store.objects.get(id=id)
    except Store.DoesNotExist:
        return Response({"error": "Store not found"}, status=404)

    orders = Order.objects.filter(store=store, status="Pending").order_by('-created_at')
    data = []
    for order in orders:
        items = OrderItem.objects.filter(order=order).select_related('product')
        item_list = [
            {"name": i.product.name, "quantity": i.quantity, "price": i.product.price}
            for i in items
        ]
        data.append({
            "order_id": order.id,
            "items": item_list,
            "total": order.total_price,
            "status": order.status,
            "date": order.created_at.strftime("%d %b %Y"),
        })
    return Response(data)


@api_view(['POST'])
@permission_classes([AllowAny])
def update_order_status(request):
    order_id = request.data.get('order_id')
    status = request.data.get('status')

    try:
        order = Order.objects.get(id=order_id)
    except Order.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)

    order.status = status
    order.save()
    return Response({"message": "Order updated"})


@api_view(['GET'])
@permission_classes([AllowAny])
def stock_alerts(request, id):
    try:
        store = Store.objects.get(id=id)
    except Store.DoesNotExist:
        return Response({"error": "Store not found"}, status=404)

    products = Product.objects.filter(store=store)
    low_stock = [
        {"name": p.name, "quantity": p.quantity}
        for p in products if p.quantity <= 5
    ]
    high_demand = [
        {"name": p.name, "quantity": p.quantity}
        for p in products if p.quantity >= 10
    ]
    return Response({"low_stock": low_stock, "high_demand": high_demand})


@api_view(['POST'])
@permission_classes([AllowAny])
def add_product(request):
    Product.objects.create(
        store_id=request.data['store_id'],
        name=request.data['name'],
        price=request.data['price'],
        quantity=request.data['quantity'],
    )
    return Response({"msg": "Added"})


@api_view(['DELETE'])
@permission_classes([AllowAny])
def delete_product(request, id):
    try:
        Product.objects.get(id=id).delete()
    except Product.DoesNotExist:
        return Response({"error": "Not found"}, status=404)
    return Response({"msg": "Deleted"})


@api_view(['POST'])
@permission_classes([AllowAny])
def update_product(request, id):
    try:
        p = Product.objects.get(id=id)
    except Product.DoesNotExist:
        return Response({"error": "Not found"}, status=404)

    p.price = request.data.get('price', p.price)
    p.quantity = request.data.get('quantity', p.quantity)
    p.name = request.data.get('name', p.name)
    p.save()
    return Response({"msg": "Updated"})

@api_view(['POST'])
@permission_classes([AllowAny])  # You can tighten this later
def update_store_details(request, id):
    """Update basic store account details."""
    try:
        store = Store.objects.get(id=id)
    except Store.DoesNotExist:
        return Response({"error": "Store not found"}, status=404)

    store.name       = request.data.get('name',       store.name)
    store.owner_name = request.data.get('owner_name', store.owner_name)
    store.email      = request.data.get('email',      store.email)
    store.phone      = request.data.get('phone',      store.phone)
    store.address    = request.data.get('address',    store.address)
    store.save()

    return Response({"message": "Store updated"})


# ─────────────────────────────────────────────
# PAGE VIEWS
# ─────────────────────────────────────────────

def login_page(request):
    """Root / login page."""
    return render(request, 'customer/login.html')


def customer_home(request):
    return render(request, 'customer/homepage.html')


def customer_cart(request):
    return render(request, 'customer/cart.html')


def customer_account(request):
    return render(request, 'customer/account.html')


def customer_reorder(request):
    return render(request, 'customer/reorder.html')


def store_dashboard_page(request):
    return render(request, 'store/homepage.html')


def store_orders_page(request):
    return render(request, 'store/orders.html')


def store_stock_page(request):
    return render(request, 'store/Stock.html')


def store_account_page(request):
    return render(request, 'store/viewport.html')