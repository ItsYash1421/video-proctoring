#!/bin/bash

# ProctorMeet Installation Script
echo "🎯 ProctorMeet - AI-Powered Video Interview Platform"
echo "=================================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Node.js is installed
check_node() {
    if command -v node &> /dev/null; then
        NODE_VERSION=$(node --version)
        print_success "Node.js is installed: $NODE_VERSION"
        
        # Check if version is 18 or higher
        NODE_MAJOR_VERSION=$(echo $NODE_VERSION | cut -d'.' -f1 | sed 's/v//')
        if [ "$NODE_MAJOR_VERSION" -lt 18 ]; then
            print_warning "Node.js version 18+ is recommended. Current version: $NODE_VERSION"
        fi
    else
        print_error "Node.js is not installed. Please install Node.js 18+ from https://nodejs.org/"
        exit 1
    fi
}

# Check if npm is installed
check_npm() {
    if command -v npm &> /dev/null; then
        NPM_VERSION=$(npm --version)
        print_success "npm is installed: $NPM_VERSION"
    else
        print_error "npm is not installed. Please install npm."
        exit 1
    fi
}

# Install dependencies
install_dependencies() {
    print_status "Installing dependencies..."
    
    # Install root dependencies
    print_status "Installing root dependencies..."
    npm install
    
    # Install backend dependencies
    print_status "Installing backend dependencies..."
    cd backend
    npm install
    cd ..
    
    # Install frontend dependencies
    print_status "Installing frontend dependencies..."
    cd frontend
    npm install
    cd ..
    
    print_success "All dependencies installed successfully!"
}

# Setup environment files
setup_environment() {
    print_status "Setting up environment files..."
    
    # Backend environment
    if [ ! -f "backend/.env" ]; then
        cp backend/.env.example backend/.env
        print_success "Created backend/.env from example"
        print_warning "Please update the MongoDB URI in backend/.env"
    else
        print_warning "backend/.env already exists, skipping..."
    fi
    
    # Frontend environment (if needed)
    if [ ! -f "frontend/.env.local" ]; then
        echo "NEXT_PUBLIC_API_URL=http://10.183.82.185:8000" > frontend/.env.local
        print_success "Created frontend/.env.local"
    else
        print_warning "frontend/.env.local already exists, skipping..."
    fi
}

# Create necessary directories
create_directories() {
    print_status "Creating necessary directories..."
    
    mkdir -p frontend/public/models
    mkdir -p backend/uploads
    mkdir -p backend/recordings
    
    print_success "Directories created successfully!"
}

# Display final instructions
show_instructions() {
    echo ""
    echo "🎉 Installation completed successfully!"
    echo "======================================"
    echo ""
    echo "Next steps:"
    echo "1. Update your MongoDB URI in backend/.env"
    echo "2. Start the development servers:"
    echo "   ${GREEN}npm run dev${NC}"
    echo ""
    echo "The application will be available at:"
    echo "• Frontend: ${BLUE}http://10.183.82.185:8001${NC}"
    echo "• Backend:  ${BLUE}http://10.183.82.185:8000${NC}"
    echo ""
    echo "Demo accounts:"
    echo "• Interviewer: interviewer@demo.com / password123"
    echo "• Candidate:   candidate@demo.com / password123"
    echo ""
    echo "For more information, check the README.md file."
    echo ""
}

# Main installation process
main() {
    print_status "Starting ProctorMeet installation..."
    echo ""
    
    check_node
    check_npm
    install_dependencies
    setup_environment
    create_directories
    show_instructions
}

# Run main function
main