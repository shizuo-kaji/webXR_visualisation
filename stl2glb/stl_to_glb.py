#!/usr/bin/env python3
"""
STL to GLB Converter

This script converts STL files (binary or ASCII) to GLB format.
GLB is the binary version of glTF (GL Transmission Format), which is 
widely used for 3D models on the web and in various applications.

Usage:
    python stl_to_glb.py input.stl output.glb
    python stl_to_glb.py input.stl  # Creates input.glb automatically
"""

import sys
import argparse
from pathlib import Path

try:
    import trimesh
except ImportError:
    print("Error: trimesh library is required.")
    print("Install it with: pip install trimesh")
    sys.exit(1)


def convert_stl_to_glb(input_path, output_path=None):
    """
    Convert an STL file to GLB format.
    
    Args:
        input_path (str): Path to the input STL file
        output_path (str, optional): Path for the output GLB file. 
                                    If None, uses input filename with .glb extension
    
    Returns:
        str: Path to the created GLB file
    """
    input_path = Path(input_path)
    
    # Validate input file exists
    if not input_path.exists():
        raise FileNotFoundError(f"Input file not found: {input_path}")
    
    # Validate input file extension
    if input_path.suffix.lower() != '.stl':
        raise ValueError(f"Input file must be an STL file, got: {input_path.suffix}")
    
    # Determine output path
    if output_path is None:
        output_path = input_path.with_suffix('.glb')
    else:
        output_path = Path(output_path)
    
    # Ensure output has .glb extension
    if output_path.suffix.lower() != '.glb':
        output_path = output_path.with_suffix('.glb')
    
    print(f"Loading STL file: {input_path}")
    
    # Load the STL file
    mesh = trimesh.load_mesh(str(input_path))
    
    # Print some info about the mesh
    print(f"Mesh loaded successfully:")
    print(f"  - Vertices: {len(mesh.vertices)}")
    print(f"  - Faces: {len(mesh.faces)}")
    print(f"  - Watertight: {mesh.is_watertight}")
    print(f"  - Volume: {mesh.volume:.2f}")
    
    # Export to GLB
    print(f"Exporting to GLB: {output_path}")
    mesh.export(str(output_path), file_type='glb')
    
    print(f"Conversion complete! Output saved to: {output_path}")
    return str(output_path)


def main():
    parser = argparse.ArgumentParser(
        description='Convert STL files to GLB format',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  %(prog)s model.stl
  %(prog)s model.stl output.glb
  %(prog)s /path/to/model.stl /path/to/output.glb
        """
    )
    
    parser.add_argument(
        'input',
        help='Path to input STL file'
    )
    
    parser.add_argument(
        'output',
        nargs='?',
        default=None,
        help='Path to output GLB file (optional, defaults to input name with .glb extension)'
    )
    
    parser.add_argument(
        '-v', '--version',
        action='version',
        version='%(prog)s 1.0'
    )
    
    args = parser.parse_args()
    
    try:
        convert_stl_to_glb(args.input, args.output)
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()
