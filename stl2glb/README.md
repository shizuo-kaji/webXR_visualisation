# STL to GLB Converter

A simple Python tool to convert STL files to GLB (binary glTF) format.

## Features

- Convert single STL files to GLB format
- Batch convert entire directories of STL files
- Supports both binary and ASCII STL files
- Displays mesh information (vertices, faces, volume)
- Command-line interface with helpful options

## Installation

1. Make sure you have Python 3.6 or newer installed

2. Install the required dependency:
```bash
pip install trimesh
```

That's it! The trimesh library handles all the 3D file format conversions.

## Usage

### Single File Conversion

Convert a single STL file:
```bash
python stl_to_glb.py input.stl
```

This creates `input.glb` in the same directory.

Specify a custom output path:
```bash
python stl_to_glb.py input.stl output.glb
python stl_to_glb.py model.stl /path/to/converted_model.glb
```

### Batch Conversion

Convert all STL files in a directory:
```bash
python batch_convert.py /path/to/stl/folder
```

Convert to a different output directory:
```bash
python batch_convert.py /path/to/stl/folder /path/to/output/folder
```

## What is GLB?

GLB is the binary version of glTF (GL Transmission Format), a modern 3D file format designed for:
- Efficient transmission and loading of 3D models
- Web applications (WebGL, Three.js)
- Game engines (Unity, Unreal)
- AR/VR applications
- 3D model viewers

GLB files are self-contained and include all resources (geometry, textures, etc.) in a single binary file.

## Example Output

```
Loading STL file: model.stl
Mesh loaded successfully:
  - Vertices: 1542
  - Faces: 3080
  - Watertight: True
  - Volume: 125.34
Exporting to GLB: model.glb
Conversion complete! Output saved to: model.glb
```

## Troubleshooting

**Import Error**: If you get an import error, make sure trimesh is installed:
```bash
pip install trimesh
```

**File Not Found**: Check that your STL file path is correct and the file exists.

**Invalid STL**: Make sure your input file is a valid STL file (binary or ASCII format).

## Python API

You can also use the converter in your own Python scripts:

```python
from stl_to_glb import convert_stl_to_glb

# Convert a file
convert_stl_to_glb('input.stl', 'output.glb')

# Or let it auto-name the output
convert_stl_to_glb('input.stl')
```

## Requirements

- Python 3.6+
- trimesh

## License

This is a simple utility script - feel free to use and modify as needed!
