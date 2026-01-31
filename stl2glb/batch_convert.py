#!/usr/bin/env python3
"""
Batch STL to GLB Converter

This script converts all STL files in a directory to GLB format.

Usage:
    python batch_convert.py /path/to/stl/folder
    python batch_convert.py /path/to/stl/folder /path/to/output/folder
"""

import sys
from pathlib import Path

try:
    import trimesh
except ImportError:
    print("Error: trimesh library is required.")
    print("Install it with: pip install trimesh")
    sys.exit(1)


def batch_convert_stl_to_glb(input_dir, output_dir=None):
    """
    Convert all STL files in a directory to GLB format.
    
    Args:
        input_dir (str): Directory containing STL files
        output_dir (str, optional): Directory for output GLB files.
                                   If None, uses the same as input_dir
    """
    input_dir = Path(input_dir)
    
    if not input_dir.exists():
        raise FileNotFoundError(f"Input directory not found: {input_dir}")
    
    if not input_dir.is_dir():
        raise ValueError(f"Input path is not a directory: {input_dir}")
    
    # Set output directory
    if output_dir is None:
        output_dir = input_dir
    else:
        output_dir = Path(output_dir)
        output_dir.mkdir(parents=True, exist_ok=True)
    
    # Find all STL files
    stl_files = list(input_dir.glob('*.stl')) + list(input_dir.glob('*.STL'))
    
    if not stl_files:
        print(f"No STL files found in {input_dir}")
        return
    
    print(f"Found {len(stl_files)} STL file(s) to convert\n")
    
    successful = 0
    failed = 0
    
    for stl_file in stl_files:
        output_file = output_dir / stl_file.with_suffix('.glb').name
        
        try:
            print(f"Converting: {stl_file.name}")
            mesh = trimesh.load_mesh(str(stl_file))
            mesh.export(str(output_file), file_type='glb')
            print(f"  ✓ Saved to: {output_file.name}\n")
            successful += 1
        except Exception as e:
            print(f"  ✗ Failed: {e}\n")
            failed += 1
    
    print(f"\nConversion complete!")
    print(f"  Successful: {successful}")
    print(f"  Failed: {failed}")


if __name__ == '__main__':
    if len(sys.argv) < 2:
        print("Usage: python batch_convert.py <input_dir> [output_dir]")
        sys.exit(1)
    
    input_directory = sys.argv[1]
    output_directory = sys.argv[2] if len(sys.argv) > 2 else None
    
    try:
        batch_convert_stl_to_glb(input_directory, output_directory)
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)
