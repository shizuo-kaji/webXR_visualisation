const JSZip = require('jszip');
const fs = require('fs');
const path = require('path');

function parseSTLBinary(buffer) {
    const dataView = new DataView(buffer);
    const triangleCount = dataView.getUint32(80, true);

    const vertices = [];
    const cells = [];
    const vertexMap = new Map();

    let offset = 84;

    for (let i = 0; i < triangleCount; i++) {
        // Skip normal (12 bytes)
        offset += 12;

        const triIndices = [];

        // Read 3 vertices
        for (let v = 0; v < 3; v++) {
            const x = dataView.getFloat32(offset, true);
            const y = dataView.getFloat32(offset + 4, true);
            const z = dataView.getFloat32(offset + 8, true);
            offset += 12;

            // Create vertex key for deduplication
            const key = `${x.toFixed(6)},${y.toFixed(6)},${z.toFixed(6)}`;

            let vertexIndex;
            if (vertexMap.has(key)) {
                vertexIndex = vertexMap.get(key);
            } else {
                vertexIndex = vertices.length / 3;
                vertexMap.set(key, vertexIndex);
                vertices.push(x, y, z);
            }
            triIndices.push(vertexIndex);
        }

        // Skip attribute byte count (2 bytes)
        offset += 2;

        // Add cell: 3, v0, v1, v2
        cells.push(3, triIndices[0], triIndices[1], triIndices[2]);
    }

    return { vertices, cells };
}

function parseSTLAscii(text) {
    const vertices = [];
    const cells = [];
    const vertexMap = new Map();

    const lines = text.split('\n');
    let triIndices = [];

    for (const line of lines) {
        const trimmed = line.trim();

        if (trimmed.startsWith('vertex ')) {
            const parts = trimmed.split(/\s+/);
            const x = parseFloat(parts[1]);
            const y = parseFloat(parts[2]);
            const z = parseFloat(parts[3]);

            const key = `${x.toFixed(6)},${y.toFixed(6)},${z.toFixed(6)}`;

            let vertexIndex;
            if (vertexMap.has(key)) {
                vertexIndex = vertexMap.get(key);
            } else {
                vertexIndex = vertices.length / 3;
                vertexMap.set(key, vertexIndex);
                vertices.push(x, y, z);
            }
            triIndices.push(vertexIndex);
        } else if (trimmed === 'endfacet') {
            if (triIndices.length === 3) {
                cells.push(3, triIndices[0], triIndices[1], triIndices[2]);
            }
            triIndices = [];
        }
    }

    return { vertices, cells };
}

function isSTLBinary(buffer) {
    // Check if it's binary by looking at header
    // ASCII files start with "solid"
    const header = new Uint8Array(buffer, 0, 5);
    const text = String.fromCharCode(...header);

    if (text !== 'solid') {
        return true;
    }

    // Could still be binary with "solid" in header, check size
    const dataView = new DataView(buffer);
    const triangleCount = dataView.getUint32(80, true);
    const expectedSize = 84 + triangleCount * 50;

    // If size matches binary format, it's binary
    if (Math.abs(buffer.byteLength - expectedSize) < 10) {
        return true;
    }

    return false;
}

async function convertSTLtoJS(inputPath, outputPath) {
    const buffer = fs.readFileSync(inputPath);
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

    let result;
    if (isSTLBinary(arrayBuffer)) {
        console.log('Detected binary STL format');
        result = parseSTLBinary(arrayBuffer);
    } else {
        console.log('Detected ASCII STL format');
        const text = buffer.toString('utf-8');
        result = parseSTLAscii(text);
    }

    const { vertices, cells } = result;

    console.log(`Parsed ${vertices.length / 3} unique vertices`);
    console.log(`Parsed ${cells.length / 4} triangles`);

    // Create typed arrays
    const points = new Float32Array(vertices);
    const cellsArray = new Uint32Array(cells);

    // Base64 encode
    const pointsB64 = Buffer.from(points.buffer).toString('base64');
    const cellsB64 = Buffer.from(cellsArray.buffer).toString('base64');

    // Create index JSON
    const index = {
        hashes: {
            points_hash: {
                hash: "points_hash",
                type: "Float32Array",
                vtk: "vtkPoints",
                content: pointsB64
            },
            cells_hash: {
                hash: "cells_hash",
                type: "Uint32Array",
                vtk: "vtkCellArray",
                content: cellsB64
            }
        }
    };

    // Create ZIP
    const zip = new JSZip();
    zip.file("index.json", JSON.stringify(index));

    const zipContent = await zip.generateAsync({ type: "base64" });

    const fileContent = `var base64Str = "${zipContent}";\n`;

    fs.writeFileSync(outputPath, fileContent);
    console.log(`Written to ${outputPath}`);
}

// Command line usage
const args = process.argv.slice(2);

if (args.length < 1) {
    console.log('Usage: node stl_to_js.js <input.stl> [output.js]');
    console.log('  input.stl  - Input STL file (binary or ASCII)');
    console.log('  output.js  - Output JS file (default: <input>_data.js)');
    process.exit(1);
}

const inputPath = args[0];
const outputPath = args[1] || inputPath.replace(/\.stl$/i, '_data.js');

convertSTLtoJS(inputPath, outputPath).catch(err => {
    console.error('Error:', err.message);
    process.exit(1);
});
