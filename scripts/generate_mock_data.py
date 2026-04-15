"""
Script sinh dữ liệu giả (mock data) cho MongoDB
Chạy: python scripts/generate_mock_data.py
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import random
import json
from datetime import datetime, timedelta
from faker import Faker
import pymongo

fake = Faker('vi_VN')
random.seed(42)

MONGO_URL = os.getenv("MONGO_URL", "mongodb://localhost:27017")
client = pymongo.MongoClient(MONGO_URL)
db = client["ecommerce_ai"]

PRODUCTS = [
    {"id": "DELL-XPS14",   "name": "Dell XPS 14",                  "category": "laptop",    "price": 35990000},
    {"id": "MAC-AIR-M4-15","name": "MacBook Air M4 15 inch",        "category": "laptop",    "price": 42990000},
    {"id": "LEN-X1-GEN12", "name": "Lenovo ThinkPad X1 Carbon Gen 12","category":"laptop",  "price": 38500000},
    {"id": "ASUS-ROG-G16", "name": "ASUS ROG Strix G16",            "category": "laptop",    "price": 45000000},
    {"id": "IP16PM-256",   "name": "iPhone 16 Pro Max 256GB",        "category": "phone",     "price": 34990000},
    {"id": "SAM-S25U",     "name": "Samsung Galaxy S25 Ultra",       "category": "phone",     "price": 31990000},
    {"id": "LOG-MXM3S",    "name": "Chuột Logitech MX Master 3S",   "category": "accessory", "price":  2290000},
    {"id": "SONY-WH5",     "name": "Tai nghe Sony WH-1000XM5",      "category": "accessory", "price":  8490000},
    {"id": "KEY-K8PRO",    "name": "Bàn phím cơ Keychron K8 Pro",   "category": "accessory", "price":  3200000},
    {"id": "OPPO-F27",     "name": "OPPO Find N3",                   "category": "phone",     "price": 20990000},
    {"id": "DELL-INS15",   "name": "Dell Inspiron 15 3000",          "category": "laptop",    "price": 14990000},
    {"id": "NIKE-AF1",     "name": "Giày Nike Air Force 1 '07",      "category": "fashion",   "price":  2500000},
    {"id": "ADIDAS-UB",    "name": "Giày Adidas Ultraboost 22",      "category": "fashion",   "price":  3200000},
    {"id": "CASIO-GW",     "name": "Đồng hồ Casio G-Shock GA-2100", "category": "fashion",   "price":  2700000},
    {"id": "UNIQLO-JKT",   "name": "Áo khoác nam Uniqlo",            "category": "fashion",   "price":   890000},
    {"id": "DALE-CAR",     "name": "Đắc Nhân Tâm - Dale Carnegie",  "category": "book",      "price":    89000},
    {"id": "ATOM-HABIT",   "name": "Atomic Habits",                  "category": "book",      "price":    95000},
    {"id": "AIRPODS-PRO2", "name": "AirPods Pro 2",                  "category": "accessory", "price": 6490000},
    {"id": "SAMSUNG-TV",   "name": "Samsung Smart TV 55\" 4K",       "category": "tv",        "price": 15990000},
    {"id": "PHILLIPS-BLND","name": "Máy xay sinh tố Philips HR2041", "category": "appliance", "price":   890000},
]

ACTION_TYPES = ["view", "click", "add_to_cart", "purchase", "search", "wishlist", "remove_from_cart"]
ACTION_WEIGHTS = [30, 25, 15, 10, 12, 5, 3]

def random_date(days_back=365):
    return datetime.now() - timedelta(days=random.randint(0, days_back))

def generate_segment_profile():
    r = random.random()
    if r < 0.05:
        return "VIP", random.uniform(0.6, 0.9), random.uniform(0.1, 0.25), random.uniform(100_000_000, 200_000_000)
    elif r < 0.20:
        return "Loyal", random.uniform(0.3, 0.6), random.uniform(0.2, 0.4), random.uniform(10_000_000, 50_000_000)
    elif r < 0.60:
        return "New", random.uniform(0.1, 0.35), random.uniform(0.1, 0.3), random.uniform(0, 5_000_000)
    else:
        return "At-Risk", random.uniform(0.05, 0.2), random.uniform(0.5, 0.8), random.uniform(1_000_000, 15_000_000)

def generate_customers(n=500):
    customers = []
    for i in range(n):
        segment, purchase_prob, churn_risk, total_spent = generate_segment_profile()
        reg_date = random_date(730)
        cid = f"CUST-{i+1:04d}"
        num_orders = int(total_spent / 8_000_000) + random.randint(0, 5)
        customers.append({
            "customer_id": cid,
            "name": fake.name(),
            "email": fake.email(),
            "phone": fake.phone_number(),
            "address": fake.address(),
            "segment": segment,
            "purchase_probability": round(purchase_prob, 4),
            "churn_risk": round(churn_risk, 4),
            "total_spent": round(total_spent, 0),
            "num_orders": max(num_orders, 0),
            "registered_at": reg_date,
            "last_active": random_date(180) if segment != "At-Risk" else random_date(365),
            "loyalty_points": int(total_spent / 100_000),
        })
    return customers

def generate_behaviors(customers, n_per_customer=30):
    behaviors = []
    for cust in customers:
        cid = cust["customer_id"]
        seg = cust["segment"]
        # Số hành vi theo segment
        count = {"VIP": 80, "Loyal": 50, "New": 20, "At-Risk": 10}.get(seg, 20)
        count += random.randint(-5, 5)

        fav_products = random.sample(PRODUCTS, min(5, len(PRODUCTS)))
        for _ in range(max(count, 1)):
            prod = random.choice(fav_products)
            action = random.choices(ACTION_TYPES, weights=ACTION_WEIGHTS)[0]
            ts = random_date(180)
            behaviors.append({
                "customer_id": cid,
                "action": action,
                "product_id": prod["id"],
                "product_name": prod["name"],
                "category": prod["category"],
                "price": prod["price"],
                "timestamp": ts,
                "session_id": f"SESS-{random.randint(100000,999999)}",
                "duration_seconds": random.randint(5, 300) if action in ["view","click"] else 0,
            })
    return behaviors

def generate_orders(customers):
    orders = []
    statuses = ["Hoàn thành", "Đang giao", "Đã hủy", "Chờ xác nhận"]
    status_weights = [70, 15, 10, 5]
    for cust in customers:
        num = cust["num_orders"]
        for _ in range(num):
            items = random.sample(PRODUCTS, random.randint(1, 3))
            total = sum(p["price"] * random.randint(1, 2) for p in items)
            order_date = random_date(365)
            status = random.choices(statuses, weights=status_weights)[0]
            orders.append({
                "order_id": f"ORD-{random.randint(100000,999999)}",
                "customer_id": cust["customer_id"],
                "items": [{"product_id": p["id"], "product_name": p["name"],
                           "category": p["category"], "price": p["price"],
                           "quantity": random.randint(1, 2)} for p in items],
                "total_amount": round(total, 0),
                "status": status,
                "created_at": order_date,
                "payment_method": random.choice(["COD", "Chuyển khoản", "Thẻ tín dụng", "MoMo", "ZaloPay"]),
                "shipping_address": cust["address"],
            })
    return orders

def main():
    print("🔄 Đang sinh dữ liệu mock...")

    # Xóa dữ liệu cũ
    db.customers.drop()
    db.behaviors.drop()
    db.orders.drop()
    db.products.drop()

    # Sinh và insert customers
    customers = generate_customers(500)
    db.customers.insert_many(customers)
    print(f"✅ Đã tạo {len(customers)} khách hàng")

    # Sinh và insert behaviors
    behaviors = generate_behaviors(customers)
    if behaviors:
        db.behaviors.insert_many(behaviors)
    print(f"✅ Đã tạo {len(behaviors)} hành vi")

    # Sinh và insert orders
    orders = generate_orders(customers)
    if orders:
        db.orders.insert_many(orders)
    print(f"✅ Đã tạo {len(orders)} đơn hàng")

    # Insert products
    db.products.insert_many(PRODUCTS)
    print(f"✅ Đã tạo {len(PRODUCTS)} sản phẩm")

    # Thống kê
    total_revenue = sum(o["total_amount"] for o in orders if o["status"] == "Hoàn thành")
    print(f"\n📊 Thống kê:")
    print(f"   Tổng khách hàng: {len(customers)}")
    print(f"   Tổng hành vi: {len(behaviors)}")
    print(f"   Tổng đơn hàng: {len(orders)}")
    print(f"   Doanh thu ước tính: {total_revenue/1e9:.1f} tỷ VNĐ")
    print(f"\n🎉 Hoàn tất! Dữ liệu đã sẵn sàng.")

if __name__ == "__main__":
    main()
