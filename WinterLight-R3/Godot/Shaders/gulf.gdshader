// Derived from gulf-skyline.js in the supplied R2 source.
shader_type spatial;
render_mode cull_back, unshaded, fog_disabled;
uniform sampler2D salt : filter_linear_mipmap, repeat_enable;uniform vec3 sun;
        varying vec2 bay;varying vec3 point; varying vec3 face; varying vec3 id;
        void vertex(){point=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;face=NORMAL;bay=UV;id=CUSTOM0.xyz;}
void fragment(){
          float y=abs(point.y);
          vec3 v=point-CAMERA_POSITION_WORLD;
          float dist=length(v);v/=dist;
          vec3 n=normalize(face),r=reflect(v,n);
          float k=id.x;
          float style=id.y;
          vec2 f=fract(bay),aa=max(vec2(.005),fwidth(bay)*.61);
          vec2 rim=smoothstep(vec2(.035,.128)-aa,vec2(.035,.128)+aa,abs(f-.5)*-1.+.5);
          float frame=mix(rim.x*rim.y,.67,smoothstep(.25,1.,max(aa.x,aa.y)));
          vec4 tile=texture(salt,(floor(bay)+floor(k*450.)+.5)/256.,-7.);
          float floorRand=texture(salt,vec2(.227,(floor(bay.y)+.5)/256.),-6.).g;
          float warm=max(dot(n,sun),0.);
          float fres=pow(1.-clamp(abs(dot(n,v)),0.,1.),3.);
          vec3 stone=mix(vec3(.069,.047,.044),vec3(.29,.172,.102),k);
          vec3 glass=mix(vec3(.031,.061,.093),vec3(.086,.048,.037),k);
          glass+=vec3(.075,.092,.132)*fres;
          glass+=vec3(.14,.047,.009)*smoothstep(.10,.45,r.y);
          glass*=.74+floorRand*.25+tile.a*.22;
          float fire=max(0.,dot(r,sun));
          glass+=vec3(3.4,1.07,.285)*(pow(fire,64.)+.12*pow(fire,8.));
          vec3 c=mix(stone*(.44+warm*1.8),glass,frame);
          float line=1.-smoothstep(.018-aa.y,.018+aa.y,min(f.y,1.-f.y));
          float lit=smoothstep(.75,.855,tile.r+.13*(floorRand-.55));
          vec3 litColor=mix(vec3(1.63,.723,.203),vec3(.56,.7,.86),smoothstep(.64,.95,tile.g));
          float quality=1.-smoothstep(.2,1.28,max(aa.x,aa.y));
          c+=litColor*mix(.045,lit*frame*(.27+.59*tile.b),quality);
          if(style>.5)c+=vec3(.34,.12,.036)*line*(.16+.68*k)*quality;
          if(style>1.5){
            c+=vec3(.22,.114,.036)*smoothstep(.9,.99,floorRand);
            c+=vec3(.47,.2,.034)*smoothstep(.67,1.,abs(sin(bay.x*.56)))*.18;
          }
          if(style<-.5)c=stone*.54;
          c*=mix(.46,1.,id.z);
          float reach=1.-exp(-max(0.,dist-78.)*.00094);
          float mist=exp(-y*.013);
          float dust=reach*(.8+mist*.49);
          vec3 air=mix(vec3(.713,.266,.103),vec3(1.27,.56,.21),mist);
          air+=vec3(.93,.285,.041)*pow(max(0.,dot(v,sun)),19.);
          c=mix(c,air,clamp(dust,0.,.93));
          if(point.y<0.)c*=vec3(.54,.65,.74);
          ALBEDO=c;
          
        }
