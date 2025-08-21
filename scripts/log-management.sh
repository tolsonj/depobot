#!/bin/bash
# scripts/log-management.sh
# Log management utilities for DepoBot Framework

# Set script to exit immediately if any command fails
set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Log directory
LOG_DIR="./logs"

# Display help
show_help() {
    echo "DepoBot Framework - Log Management"
    echo "=================================="
    echo ""
    echo "Usage: $0 [COMMAND] [OPTIONS]"
    echo ""
    echo "Commands:"
    echo "  view [log_type]     - View logs (all, error, info, email, database, workflow, api, monitoring)"
    echo "  tail [log_type]     - Tail logs in real-time"
    echo "  rotate              - Rotate log files"
    echo "  clean [days]        - Clean logs older than specified days (default: 30)"
    echo "  status              - Show log file status"
    echo "  size                - Show log file sizes"
    echo "  help                - Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 view error       - View error logs"
    echo "  $0 tail all         - Tail all logs in real-time"
    echo "  $0 clean 7          - Clean logs older than 7 days"
    echo "  $0 status           - Show log file status"
}

# Check if log directory exists
check_log_dir() {
    if [ ! -d "$LOG_DIR" ]; then
        echo -e "${YELLOW}Log directory does not exist. Creating...${NC}"
        mkdir -p "$LOG_DIR"
    fi
}

# View logs
view_logs() {
    local log_type=${1:-all}
    check_log_dir
    
    case $log_type in
        all)
            if [ -f "$LOG_DIR/depobot-all.log" ]; then
                echo -e "${BLUE}=== All Logs ===${NC}"
                cat "$LOG_DIR/depobot-all.log"
            else
                echo -e "${YELLOW}No all logs found${NC}"
            fi
            ;;
        error)
            if [ -f "$LOG_DIR/depobot-error.log" ]; then
                echo -e "${BLUE}=== Error Logs ===${NC}"
                cat "$LOG_DIR/depobot-error.log"
            else
                echo -e "${YELLOW}No error logs found${NC}"
            fi
            ;;
        info)
            if [ -f "$LOG_DIR/depobot-info.log" ]; then
                echo -e "${BLUE}=== Info Logs ===${NC}"
                cat "$LOG_DIR/depobot-info.log"
            else
                echo -e "${YELLOW}No info logs found${NC}"
            fi
            ;;
        email|database|workflow|api|monitoring)
            if [ -f "$LOG_DIR/depobot-$log_type.log" ]; then
                echo -e "${BLUE}=== $log_type Logs ===${NC}"
                cat "$LOG_DIR/depobot-$log_type.log"
            else
                echo -e "${YELLOW}No $log_type logs found${NC}"
            fi
            ;;
        *)
            echo -e "${RED}Invalid log type: $log_type${NC}"
            echo "Valid types: all, error, info, email, database, workflow, api, monitoring"
            exit 1
            ;;
    esac
}

# Tail logs in real-time
tail_logs() {
    local log_type=${1:-all}
    check_log_dir
    
    case $log_type in
        all)
            if [ -f "$LOG_DIR/depobot-all.log" ]; then
                echo -e "${BLUE}Tailing all logs... (Ctrl+C to stop)${NC}"
                tail -f "$LOG_DIR/depobot-all.log"
            else
                echo -e "${YELLOW}No all logs found${NC}"
            fi
            ;;
        error)
            if [ -f "$LOG_DIR/depobot-error.log" ]; then
                echo -e "${BLUE}Tailing error logs... (Ctrl+C to stop)${NC}"
                tail -f "$LOG_DIR/depobot-error.log"
            else
                echo -e "${YELLOW}No error logs found${NC}"
            fi
            ;;
        info)
            if [ -f "$LOG_DIR/depobot-info.log" ]; then
                echo -e "${BLUE}Tailing info logs... (Ctrl+C to stop)${NC}"
                tail -f "$LOG_DIR/depobot-info.log"
            else
                echo -e "${YELLOW}No info logs found${NC}"
            fi
            ;;
        email|database|workflow|api|monitoring)
            if [ -f "$LOG_DIR/depobot-$log_type.log" ]; then
                echo -e "${BLUE}Tailing $log_type logs... (Ctrl+C to stop)${NC}"
                tail -f "$LOG_DIR/depobot-$log_type.log"
            else
                echo -e "${YELLOW}No $log_type logs found${NC}"
            fi
            ;;
        *)
            echo -e "${RED}Invalid log type: $log_type${NC}"
            echo "Valid types: all, error, info, email, database, workflow, api, monitoring"
            exit 1
            ;;
    esac
}

# Rotate log files
rotate_logs() {
    check_log_dir
    
    echo -e "${BLUE}Rotating log files...${NC}"
    
    # Get current timestamp
    timestamp=$(date +"%Y%m%d_%H%M%S")
    
    # Rotate each log file
    for log_file in "$LOG_DIR"/*.log; do
        if [ -f "$log_file" ]; then
            filename=$(basename "$log_file")
            name_without_ext="${filename%.*}"
            extension="${filename##*.}"
            
            # Create backup with timestamp
            backup_file="$LOG_DIR/${name_without_ext}_${timestamp}.${extension}"
            
            if [ -s "$log_file" ]; then
                mv "$log_file" "$backup_file"
                echo -e "${GREEN}Rotated: $filename -> $(basename "$backup_file")${NC}"
            else
                echo -e "${YELLOW}Skipped empty file: $filename${NC}"
            fi
        fi
    done
    
    echo -e "${GREEN}Log rotation completed${NC}"
}

# Clean old logs
clean_logs() {
    local days=${1:-30}
    check_log_dir
    
    echo -e "${BLUE}Cleaning logs older than $days days...${NC}"
    
    # Find and remove old log files
    find "$LOG_DIR" -name "*.log" -type f -mtime +$days -exec rm -f {} \;
    
    # Count remaining files
    remaining=$(find "$LOG_DIR" -name "*.log" -type f | wc -l)
    
    echo -e "${GREEN}Cleanup completed. $remaining log files remaining.${NC}"
}

# Show log file status
show_status() {
    check_log_dir
    
    echo -e "${BLUE}=== Log File Status ===${NC}"
    echo ""
    
    if [ ! "$(ls -A "$LOG_DIR" 2>/dev/null)" ]; then
        echo -e "${YELLOW}No log files found${NC}"
        return
    fi
    
    # List all log files with details
    for log_file in "$LOG_DIR"/*.log; do
        if [ -f "$log_file" ]; then
            filename=$(basename "$log_file")
            size=$(du -h "$log_file" | cut -f1)
            lines=$(wc -l < "$log_file" 2>/dev/null || echo "0")
            modified=$(stat -f "%Sm" "$log_file" 2>/dev/null || stat -c "%y" "$log_file" 2>/dev/null || echo "Unknown")
            
            echo -e "${GREEN}$filename${NC}"
            echo "  Size: $size"
            echo "  Lines: $lines"
            echo "  Modified: $modified"
            echo ""
        fi
    done
}

# Show log file sizes
show_sizes() {
    check_log_dir
    
    echo -e "${BLUE}=== Log File Sizes ===${NC}"
    echo ""
    
    if [ ! "$(ls -A "$LOG_DIR" 2>/dev/null)" ]; then
        echo -e "${YELLOW}No log files found${NC}"
        return
    fi
    
    # Show total size
    total_size=$(du -sh "$LOG_DIR" 2>/dev/null | cut -f1 || echo "0")
    echo -e "${GREEN}Total log directory size: $total_size${NC}"
    echo ""
    
    # List individual file sizes
    for log_file in "$LOG_DIR"/*.log; do
        if [ -f "$log_file" ]; then
            filename=$(basename "$log_file")
            size=$(du -h "$log_file" | cut -f1)
            echo -e "${GREEN}$filename${NC}: $size"
        fi
    done
}

# Main script logic
main() {
    local command=${1:-help}
    
    case $command in
        view)
            view_logs "$2"
            ;;
        tail)
            tail_logs "$2"
            ;;
        rotate)
            rotate_logs
            ;;
        clean)
            clean_logs "$2"
            ;;
        status)
            show_status
            ;;
        size)
            show_sizes
            ;;
        help|--help|-h)
            show_help
            ;;
        *)
            echo -e "${RED}Unknown command: $command${NC}"
            echo ""
            show_help
            exit 1
            ;;
    esac
}

# Run main function with all arguments
main "$@"
