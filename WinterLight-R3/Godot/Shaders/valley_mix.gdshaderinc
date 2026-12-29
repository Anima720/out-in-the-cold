// Translated by Tools/valley.py from R2.
vec2 mapP=localP.xz;
        vec2 ruv=mapP*.0117+vec2(localP.y*.004,localP.y*.013);
        vec3 slateF=texture(shale,ruv).rgb;
        float rift=texture(shale,ruv*vec2(2.17,.27)).g;
        float stone=slateF.g+rift-.203;
        float outward=smoothstep(280.,392.,max(abs(mapP.x),abs(mapP.y)));
        float alpine=smoothstep(87.,476.,localP.y);
        float shear=vRelief.z+.51*stone+.235*vRelief.y+.186*alpine;
        float coverF=1.-smoothstep(.54,.93,shear);
        float moss=smoothstep(.34,1.0,vRelief.x+.36*stone);
        vec3 cliff=slateF*vec3(.58,.706,.839)+vec3(.003,.009,.013);
        vec3 snowF=col.rgb*(1.+.26*vRelief.y+.46*stone+.32*alpine);
        vec3 ridge=mix(snowF,cliff,coverF);
        ridge*=1.-.24*moss;
        col.rgb=mix(col.rgb,ridge,outward);
        float boughs=texture(canopyShade,mapP/4096.+.5).r;
        col.rgb*=1.-vec3(.81,.742,.65)*boughs;
        // Two compacted wheel pairs, softened as soon as a track is
        // narrower than the pixel footprint. Ice under the viaduct is bare.
        float stripN=min(abs(vLane.x),abs(vLane.y)*.837);
        float aaF=max(.15,.64*fwidth(stripN));
        float roadF=(1.-smoothstep(4.8-aaF,5.8+aaF,stripN))*
          (1.-smoothstep(1590.,2240.,length(mapP)));
        roadF*=1.-(1.-smoothstep(135.,161.,abs(mapP.x-696.028)))*
          (1.-smoothstep(14.,38.,abs(mapP.y+825.)));
        float trackF=(1.-smoothstep(.18,.41+aaF,abs(abs(stripN-2.27)-.9)))*
          (1.-smoothstep(.35,1.41,aaF));
        float rutF=1.-smoothstep(3.61-aaF,4.25+aaF,stripN);
        col.rgb*=1.+roadF*(.114-rutF*(.43+.13*trackF-.27*stone));
        float shoreF=vLane.z+stone*5.;
        float bankF=1.-smoothstep(-1.8,2.5,shoreF);
        vec3 skin=texture(glacier,mapP*.021+vec2(vRelief.y*.04,0.)).rgb;
        vec3 jade=skin*vec3(.16,.24,.31)+vec3(.012,.043,.061);
        float silt=smoothstep(-34.,0.,shoreF+13.*vRelief.y+29.*stone);
        jade=mix(jade,vec3(.33,.456,.526),silt*.64);
        jade+=vec3(.113,.125,.14)*(1.-smoothstep(.66,3.6,abs(shoreF+2.3)));
        col.rgb=mix(col.rgb,jade,bankF);
 rough=mix(rough,.51,bankF);
 painted_n=normalize(mix(painted_n,flat_n,.72*bankF));
