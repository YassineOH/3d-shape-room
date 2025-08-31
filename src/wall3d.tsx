import { Canvas } from '@react-three/fiber';
import { OrbitControls, Text } from '@react-three/drei';
import { Shape, ShapeUtils, Path, DoubleSide } from 'three';
import React from 'react';

type ShapeType = 'triangle' | 'rectangle';

interface Opening {
  type: 'door' | 'window';
  width: number;
  height: number;
}

interface WallDef {
  type: ShapeType;
  a: number; // height
  b: number; // base/width
  c?: number;
  d?: number;
  color: string;
  openings: Opening[];
}

function createShape(
  type: ShapeType,
  a: number,
  b: number,
  c: number = 0,
  d: number = 0,
  openings: Opening[] = []
): Shape {
  const shape = new Shape();

  if (type === 'triangle') {
    if (c > 0) {
      const x = (c * c + a * a - b * b) / (2 * c);
      const y = Math.sqrt(Math.abs(a * a - x * x));
      shape.moveTo(0, 0);
      shape.lineTo(x, y);
      shape.lineTo(c, 0);
      shape.closePath();
    }
  } else if (type === 'rectangle') {
    shape.moveTo(0, 0);
    shape.lineTo(b, 0);
    shape.lineTo(b, a);
    shape.lineTo(0, a);
    shape.closePath();
  }

  // Add openings as holes
  if (type === 'rectangle' && openings.length > 0) {
    const spacing = b / (openings.length + 1);

    openings.forEach((op, i) => {
      const holeX = spacing * (i + 1) - op.width / 2;
      const holeY = op.type === 'door' ? 0 : 0.5;

      const hole = new Path();
      hole.moveTo(holeX, holeY);
      hole.lineTo(holeX + op.width, holeY);
      hole.lineTo(holeX + op.width, holeY + op.height);
      hole.lineTo(holeX, holeY + op.height);
      hole.closePath();

      shape.holes.push(hole);
    });
  }

  return shape;
}

interface WallProps {
  id: string;
  wall: WallDef;
  position: [number, number, number];
  rotation?: [number, number, number];
  color: string;
  selected: boolean;
  onClick: () => void;
  onAreaComputed: (id: string, area: number) => void;
}

function Wall({
  id,
  wall,
  position,
  rotation = [0, 0, 0],
  color,
  selected,
  onClick,
  onAreaComputed,
}: WallProps) {
  const shape = React.useMemo(
    () =>
      createShape(
        wall.type,
        wall.a,
        wall.b,
        wall.c ?? 0,
        wall.d ?? 0,
        wall.openings
      ),
    [wall]
  );
  const extrudeSettings = { depth: 0.2, bevelEnabled: false };

  // Compute surface once
  React.useEffect(() => {
    const area = Math.abs(ShapeUtils.area(shape.getPoints()));
    onAreaComputed(id, area);
  }, [id, shape, onAreaComputed]);

  return (
    <mesh
      position={position}
      rotation={rotation}
      castShadow
      receiveShadow
      onClick={onClick}
    >
      <extrudeGeometry args={[shape, extrudeSettings]} />
      <meshStandardMaterial
        color={selected ? 'limegreen' : color}
        roughness={0.7}
        metalness={0.1}
      />
      <Text
        position={[wall.b / 2, wall.a / 2, 0.11]}
        fontSize={0.2}
        color='black'
        anchorX='center'
        anchorY='middle'
      >
        {`${wall.type.charAt(0).toUpperCase() + wall.type.slice(1)} Wall\n${
          wall.b
        }m x ${wall.a}m`}
      </Text>
    </mesh>
  );
}

interface GroundProps {
  id: string;
  vertices: [number, number][];
  selected: boolean;
  onClick: () => void;
  onAreaComputed: (id: string, area: number) => void;
}

function Ground({
  id,
  vertices,
  selected,
  onClick,
  onAreaComputed,
}: GroundProps) {
  const shape = React.useMemo(() => {
    const s = new Shape();
    if (vertices.length > 0) {
      s.moveTo(vertices[0][0], vertices[0][1]);
      for (let i = 1; i < vertices.length; i++) {
        s.lineTo(vertices[i][0], vertices[i][1]);
      }
      s.closePath();
    }
    return s;
  }, [vertices]);

  React.useEffect(() => {
    const area = Math.abs(ShapeUtils.area(shape.getPoints()));
    onAreaComputed(id, area);
  }, [id, shape, onAreaComputed]);

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, -0.01, 0]}
      receiveShadow
      onClick={onClick}
    >
      <shapeGeometry args={[shape]} />
      <meshStandardMaterial
        color={selected ? 'limegreen' : '#8B4513'}
        roughness={0.8}
        metalness={0.1}
        side={DoubleSide}
      />
    </mesh>
  );
}

function Furniture() {
  return (
    <group>
      <Text
        position={[0, 2.5, 0]}
        fontSize={0.3}
        color='white'
        anchorX='center'
        anchorY='middle'
      >
        Room Preview
      </Text>
    </group>
  );
}

export default function RoomScene() {
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [areas, setAreas] = React.useState<Record<string, number>>({});

  const walls: WallDef[] = [
    {
      type: 'rectangle',
      a: 3.0,
      b: 4,
      color: 'red',
      openings: [{ type: 'door', width: 1, height: 2 }],
    },
    {
      type: 'rectangle',
      a: 3.0,
      b: 4,
      color: 'blue',
      openings: [{ type: 'window', width: 1, height: 1 }],
    },
    { type: 'rectangle', a: 3.0, b: 4, color: 'yellow', openings: [] },
    { type: 'rectangle', a: 3.0, b: 4, color: 'black', openings: [] },
    { type: 'rectangle', a: 3.0, b: 4, color: 'white', openings: [] },
  ];

  // compute vertices for ground
  const vertices: [number, number][] = [];
  let currentAngle = 0,
    currentX = 0,
    currentZ = 0;
  for (let i = 0; i < walls.length; i++) {
    vertices.push([currentX, -currentZ]);
    currentX += walls[i].b * Math.cos(currentAngle);
    currentZ += walls[i].b * Math.sin(currentAngle);
    currentAngle += (2 * Math.PI) / walls.length;
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function handleAreaComputed(id: string, area: number) {
    setAreas((prev) => ({ ...prev, [id]: area }));
  }

  const totalSurface = Array.from(selected).reduce(
    (acc, id) => acc + (areas[id] ?? 0),
    0
  );

  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      <Canvas
        camera={{ position: [8, 5, 8], fov: 75 }}
        shadows
        style={{ background: '#87CEEB' }}
      >
        <ambientLight intensity={0.4} />
        <directionalLight position={[10, 10, 5]} intensity={0.8} castShadow />

        {walls.map((wallDef, index) => {
          const startVertex = vertices[index];
          const endVertex = vertices[(index + 1) % vertices.length];
          const wallAngle = Math.atan2(
            endVertex[1] - startVertex[1],
            endVertex[0] - startVertex[0]
          );

          return (
            <Wall
              key={index}
              id={`wall-${index}`}
              wall={wallDef}
              position={[startVertex[0], 0, -startVertex[1]]}
              rotation={[0, wallAngle, 0]}
              color={wallDef.color}
              selected={selected.has(`wall-${index}`)}
              onClick={() => toggle(`wall-${index}`)}
              onAreaComputed={handleAreaComputed}
            />
          );
        })}

        <Ground
          id='ground'
          vertices={vertices}
          selected={selected.has('ground')}
          onClick={() => toggle('ground')}
          onAreaComputed={handleAreaComputed}
        />
        <Furniture />
        <OrbitControls target={[0, 1, 0]} />
      </Canvas>

      <div
        style={{
          position: 'absolute',
          top: '16px',
          left: '16px',
          color: 'white',
          backgroundColor: 'rgba(0, 0, 0, 0.7)',
          padding: '16px',
          borderRadius: '8px',
          fontFamily: 'Arial, sans-serif',
        }}
      >
        <h2 style={{ margin: '0 0 8px 0', fontSize: '18px' }}>
          🏠 3D Room Generator
        </h2>
        <div style={{ fontSize: '14px', marginBottom: '12px' }}>
          <p>
            <strong>Room Specs:</strong>
          </p>
          <p>Walls: {walls.length}</p>
          <p>Height: {walls[0].a}m</p>
          <p>
            Shape:{' '}
            {walls.length === 3
              ? 'Triangle'
              : walls.length === 4
              ? 'Square'
              : walls.length === 5
              ? 'Pentagon'
              : `${walls.length}-sided`}
          </p>
          {selected.size > 0 && (
            <p>
              <strong>Selected Surface:</strong> {totalSurface.toFixed(2)} m²
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
