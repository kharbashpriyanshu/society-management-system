from app.database import SessionLocal
from app.models import User
from app.core.security import hash_password

db = SessionLocal()

# Check existing users
existing_users = db.query(User).all()
print(f"Existing users: {len(existing_users)}")
for u in existing_users:
    print(f"  - {u.email} ({u.role})")

# Create sample residents if they don't exist
residents_to_create = [
    {"email": "resident@test.com", "name": "Raj Kumar", "password": "resident123", "role": "resident"},
    {"email": "priya@test.com", "name": "Priya Singh", "password": "priya123", "role": "resident"},
    {"email": "amit@test.com", "name": "Amit Patel", "password": "amit123", "role": "resident"},
]

for resident_data in residents_to_create:
    existing = db.query(User).filter(User.email == resident_data["email"]).first()
    if not existing:
        user = User(
            email=resident_data["email"],
            name=resident_data["name"],
            password=hash_password(resident_data["password"]),
            role=resident_data["role"]
        )
        db.add(user)
        print(f"Created: {resident_data['email']}")
    else:
        print(f"Already exists: {resident_data['email']}")

db.commit()

# Create a guard if doesn't exist
guard = db.query(User).filter(User.email == "guard@test.com").first()
if not guard:
    guard = User(
        email="guard@test.com",
        name="Guard User",
        password=hash_password("guard123"),
        role="guard"
    )
    db.add(guard)
    db.commit()
    print("Created: guard@test.com")

db.close()
print("\n✅ Users setup complete!")
