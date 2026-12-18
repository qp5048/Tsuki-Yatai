in vec3 pos;
in vec3 norm;
in vec2 info;
uniform mat3 R;
uniform vec3 trans;
uniform vec3 camera;
out vec3 v,n,o;
out vec2 kind;
void main(){
 o=pos*5.;
 v=R*o+trans;
 n=R*norm;
 kind=info*vec2(32.,1.);
 float z=1.-v.z/camera.z;
 gl_Position=vec4(v.xy*camera.xy,-v.z*.07,z);
}
