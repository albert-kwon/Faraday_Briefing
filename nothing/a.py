# Test file to verify IDE functionality
def hello_world():
    """Simple function to test IDE features"""
    print("Hello from your IDE!")
    return "IDE is working!"

def test_calculations():
    """Test basic calculations"""
    numbers = [1, 2, 3, 4, 5]
    total = sum(numbers)
    average = total / len(numbers)
    print(f"Numbers: {numbers}")
    print(f"Total: {total}")
    print(f"Average: {average}")
    return total, average

if __name__ == "__main__":
    print("Testing IDE functionality...")
    hello_world()
    test_calculations()
    print("IDE test completed successfully!")