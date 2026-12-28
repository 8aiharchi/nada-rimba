# blender -b -P export_design.py -- design.obj   (.mtl beside it)
import bpy, sys
src = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath=src, forward_axis="NEGATIVE_Z", up_axis="Y")
bpy.ops.export_scene.gltf(filepath="site_design.glb", export_format="GLB",
    export_yup=True, export_normals=True, export_texcoords=True)
