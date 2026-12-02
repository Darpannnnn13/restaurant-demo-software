from __future__ import annotations

from copy import deepcopy
from datetime import datetime
from itertools import count

from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

INITIAL_DATA = {
    "restaurant": {
        "name": "Saffron & Stone",
        "tagline": "Kitchen & Bar",
        "owner": "Alex Morgan",
    },
    "metrics": {
        "revenue": 28450,
        "revenue_change": 12.8,
        "orders": 86,
        "orders_change": 8.2,
        "average_order": 331,
        "average_change": 4.6,
        "tables": 18,
        "tables_total": 24,
    },
    "sales": [
        {"day": "Mon", "amount": 18200},
        {"day": "Tue", "amount": 22600},
        {"day": "Wed", "amount": 19400},
        {"day": "Thu", "amount": 27800},
        {"day": "Fri", "amount": 24100},
        {"day": "Sat", "amount": 32400},
        {"day": "Sun", "amount": 28450},
    ],
    "sales_previous_week": [
        {"day": "Mon", "amount": 15800},
        {"day": "Tue", "amount": 19400},
        {"day": "Wed", "amount": 21200},
        {"day": "Thu", "amount": 23100},
        {"day": "Fri", "amount": 21900},
        {"day": "Sat", "amount": 28700},
        {"day": "Sun", "amount": 25200},
    ],
    "orders": [
        {"id": "ORD-2841", "customer": "Maya Sharma", "items": "2 items", "type": "Dine in", "table": "T-04", "time": "2 min ago", "total": 680, "status": "Preparing"},
        {"id": "ORD-2840", "customer": "Arjun Mehta", "items": "3 items", "type": "Takeaway", "table": "—", "time": "8 min ago", "total": 1240, "status": "New"},
        {"id": "ORD-2839", "customer": "Priya Kapoor", "items": "1 item", "type": "Delivery", "table": "—", "time": "14 min ago", "total": 320, "status": "Ready"},
        {"id": "ORD-2838", "customer": "Rohan Das", "items": "4 items", "type": "Dine in", "table": "T-09", "time": "21 min ago", "total": 1860, "status": "Completed"},
        {"id": "ORD-2837", "customer": "Ananya Rao", "items": "2 items", "type": "Delivery", "table": "—", "time": "32 min ago", "total": 790, "status": "Completed"},
    ],
    "menu": [
        {"id": 1, "name": "Truffle Mushroom Risotto", "category": "Mains", "price": 480, "orders": 42, "available": True, "emoji": "🍄", "tone": "sage"},
        {"id": 2, "name": "Smoky Paneer Tikka", "category": "Starters", "price": 340, "orders": 36, "available": True, "emoji": "🧀", "tone": "peach"},
        {"id": 3, "name": "Saffron Butter Chicken", "category": "Mains", "price": 520, "orders": 31, "available": True, "emoji": "🍛", "tone": "gold"},
        {"id": 4, "name": "Rose & Lychee Cooler", "category": "Drinks", "price": 180, "orders": 27, "available": False, "emoji": "🍹", "tone": "pink"},
    ],
    "inventory": [
        {"id": 1, "name": "Fresh cream", "category": "Dairy", "stock": 2, "unit": "L", "minimum": 5, "supplier": "Daily Dairy Co."},
        {"id": 2, "name": "Button mushrooms", "category": "Produce", "stock": 3, "unit": "kg", "minimum": 4, "supplier": "Green Basket"},
        {"id": 3, "name": "Basmati rice", "category": "Pantry", "stock": 12, "unit": "kg", "minimum": 5, "supplier": "Harvest Foods"},
        {"id": 4, "name": "Paneer", "category": "Dairy", "stock": 1, "unit": "kg", "minimum": 3, "supplier": "Daily Dairy Co."},
        {"id": 5, "name": "Fresh basil", "category": "Produce", "stock": 6, "unit": "bunches", "minimum": 3, "supplier": "Green Basket"},
    ],
    "reservations": [
        {"id": 1, "name": "Ishita Verma", "guests": 4, "time": "7:00 PM", "date": "Today", "table": "T-06", "status": "Confirmed"},
        {"id": 2, "name": "Kabir Malhotra", "guests": 2, "time": "7:30 PM", "date": "Today", "table": "T-02", "status": "Pending"},
        {"id": 3, "name": "Neha & family", "guests": 6, "time": "8:00 PM", "date": "Today", "table": "T-10", "status": "Confirmed"},
        {"id": 4, "name": "Dev Patel", "guests": 3, "time": "8:30 PM", "date": "Today", "table": "T-08", "status": "Pending"},
    ],
    "customers": [
        {"name": "Maya Sharma", "initials": "MS", "orders": 18, "spent": 12480, "last_visit": "Today"},
        {"name": "Arjun Mehta", "initials": "AM", "orders": 12, "spent": 8920, "last_visit": "Today"},
        {"name": "Priya Kapoor", "initials": "PK", "orders": 9, "spent": 6340, "last_visit": "Yesterday"},
        {"name": "Rohan Das", "initials": "RD", "orders": 7, "spent": 5120, "last_visit": "Yesterday"},
        {"name": "Ananya Rao", "initials": "AR", "orders": 6, "spent": 4280, "last_visit": "Oct 18"},
    ],
}

demo_data = deepcopy(INITIAL_DATA)
order_sequence = count(2842)


@app.get("/")
def dashboard():
    return render_template("index.html")


@app.get("/api/dashboard")
def get_dashboard():
    return jsonify(demo_data)


@app.post("/api/orders")
def create_order():
    order_id = f"ORD-{next(order_sequence)}"
    order = {
        "id": order_id,
        "customer": "Walk-in guest",
        "items": "1 item",
        "type": "Dine in",
        "table": "T-12",
        "time": "Just now",
        "total": 340,
        "status": "New",
    }
    demo_data["orders"].insert(0, order)
    demo_data["metrics"]["orders"] += 1
    demo_data["metrics"]["revenue"] += order["total"]
    return jsonify({"order": order, "metrics": demo_data["metrics"]}), 201


@app.patch("/api/orders/<order_id>")
def update_order(order_id: str):
    payload = request.get_json(silent=True) or {}
    next_status = payload.get("status")
    if next_status not in {"New", "Preparing", "Ready", "Completed"}:
        return jsonify({"error": "Choose a valid order status."}), 400
    order = next((item for item in demo_data["orders"] if item["id"] == order_id), None)
    if order is None:
        return jsonify({"error": "Order not found."}), 404
    order["status"] = next_status
    return jsonify({"order": order})


@app.patch("/api/menu/<int:item_id>")
def update_menu_item(item_id: int):
    item = next((entry for entry in demo_data["menu"] if entry["id"] == item_id), None)
    if item is None:
        return jsonify({"error": "Menu item not found."}), 404
    item["available"] = not item["available"]
    return jsonify({"item": item})


@app.post("/api/menu")
def create_menu_item():
    payload = request.get_json(silent=True) or {}
    name = str(payload.get("name", "")).strip()
    category = str(payload.get("category", "")).strip()
    try:
        price = int(payload.get("price", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Enter a valid menu price."}), 400
    if not name or len(name) > 80:
        return jsonify({"error": "Menu item name is required and must be under 80 characters."}), 400
    if category not in {"Starters", "Mains", "Drinks", "Desserts"}:
        return jsonify({"error": "Choose a valid menu category."}), 400
    if price <= 0 or price > 100000:
        return jsonify({"error": "Enter a price between ₹1 and ₹100,000."}), 400
    item = {
        "id": max((entry["id"] for entry in demo_data["menu"]), default=0) + 1,
        "name": name,
        "category": category,
        "price": price,
        "orders": 0,
        "available": True,
        "emoji": "🍽",
        "tone": "sage",
    }
    demo_data["menu"].append(item)
    return jsonify({"item": item}), 201


@app.post("/api/reservations")
def create_reservation():
    payload = request.get_json(silent=True) or {}
    name = str(payload.get("name", "")).strip()
    time = str(payload.get("time", "")).strip()
    try:
        guests = int(payload.get("guests", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Enter a valid number of guests."}), 400
    if not name or len(name) > 80 or not time:
        return jsonify({"error": "Guest name and reservation time are required."}), 400
    if guests < 1 or guests > 30:
        return jsonify({"error": "Guest count must be between 1 and 30."}), 400
    reservation = {
        "id": max((entry["id"] for entry in demo_data["reservations"]), default=0) + 1,
        "name": name,
        "guests": guests,
        "time": time,
        "date": "Today",
        "table": f"T-{(len(demo_data['reservations']) % 12) + 1:02}",
        "status": "Pending",
    }
    demo_data["reservations"].append(reservation)
    return jsonify({"reservation": reservation}), 201


@app.post("/api/inventory")
def create_inventory_item():
    payload = request.get_json(silent=True) or {}
    name = str(payload.get("name", "")).strip()
    category = str(payload.get("category", "")).strip()
    unit = str(payload.get("unit", "")).strip()
    supplier = str(payload.get("supplier", "")).strip()
    try:
        stock = int(payload.get("stock", 0))
        minimum = int(payload.get("minimum", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Enter valid stock quantities."}), 400
    if not name or len(name) > 80 or not unit or not supplier:
        return jsonify({"error": "Name, unit, and supplier are required."}), 400
    if stock < 0 or minimum < 1 or stock > 100000 or minimum > 100000:
        return jsonify({"error": "Stock must be 0 or more and minimum stock must be at least 1."}), 400
    item = {
        "id": max((entry["id"] for entry in demo_data["inventory"]), default=0) + 1,
        "name": name,
        "category": category or "Other",
        "stock": stock,
        "unit": unit,
        "minimum": minimum,
        "supplier": supplier,
    }
    demo_data["inventory"].append(item)
    return jsonify({"item": item}), 201


@app.post("/api/inventory/<int:item_id>/restock")
def restock_inventory(item_id: int):
    item = next((entry for entry in demo_data["inventory"] if entry["id"] == item_id), None)
    if item is None:
        return jsonify({"error": "Inventory item not found."}), 404
    item["stock"] = max(item["stock"], item["minimum"]) + 5
    return jsonify({"item": item})


@app.patch("/api/reservations/<int:reservation_id>")
def update_reservation(reservation_id: int):
    payload = request.get_json(silent=True) or {}
    next_status = payload.get("status")
    if next_status not in {"Confirmed", "Seated", "Cancelled"}:
        return jsonify({"error": "Choose a valid reservation status."}), 400
    reservation = next(
        (entry for entry in demo_data["reservations"] if entry["id"] == reservation_id),
        None,
    )
    if reservation is None:
        return jsonify({"error": "Reservation not found."}), 404
    reservation["status"] = next_status
    return jsonify({"reservation": reservation})


@app.post("/api/demo/reset")
def reset_demo():
    global demo_data, order_sequence
    demo_data = deepcopy(INITIAL_DATA)
    order_sequence = count(2842)
    return jsonify({"message": "Demo data reset.", "data": demo_data})


@app.get("/health")
def health():
    return jsonify({"status": "ok", "checked_at": datetime.now().isoformat(timespec="seconds")})


if __name__ == "__main__":
    app.run(debug=False)
