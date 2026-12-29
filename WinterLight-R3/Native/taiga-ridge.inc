      // The source atmosphere packs four neighbouring values per texel.
      // Keep strata aligned to the rock, not the screen. Integer azimuthal
      // coefficients close exactly across the split longitude.
      vec3 talus(vec2 uv){
        vec2 w=fwidth(uv);
        float visible=1.-smoothstep(.28,1.31,max(w.x,w.y));
        vec3 d=fieldSlope(field,uv);
        return vec3(d.x-.5,d.yz)*visible;
      }
      void main(){
        vec3 N=normalize(n);
        float y=p.y;
        float rear=st.y;
        float x=st.x;
        float flow=sampleHill(vec2(x+y*.032,y*.027-x));
        vec3 flute=talus(vec2(2.*x+y*.047,x-y*.065)+vec2(1.17,-.69)*flow);
        vec3 veinField=talus(vec2(4.*x-y*.103,3.*x+y*.113)+vec2(.58*flute.x,flow*1.47));
        vec3 fissures=talus(vec2(9.*x+y*.188,5.*x-y*.273)+vec2(1.7*flow,veinField.x*.84));
        vec3 ledges=talus(vec2(2.*x-y*.352,4.*x+y*.084)+vec2(flute.x*1.24,.66*flow));
        float flutes=flute.x;
        float sharp=abs(veinField.y)*.57+abs(veinField.z)*.21+abs(fissures.y)*.32;
        float terrace=ledges.x+.265*fissures.x;
        float rock=.422*flow+.41*flutes+.296*veinField.x+.176*fissures.x;
        float cut=.155*sharp+.107*abs(flute.z)+.107*abs(ledges.y);
        float snowline=.717-.125*smoothstep(23.,182.,y)-.049*rear;
        float reach=N.y+.22*terrace-.683*rock-cut;
        float pack=smoothstep(snowline-.127,snowline+.108,reach);
        // Vary the local slope at each scale. Wind-piled snow softens the
        // micro-slopes. Bare rock preserves thin shadowed chutes and shelves.
        vec3 across=normalize(vec3(-p.z,0.,p.x));
        float dx=.213*flute.y+.241*veinField.y+.146*fissures.y+.082*ledges.z;
        float dy=.158*flute.z+.192*veinField.z+.116*fissures.z-.129*ledges.y;
        vec3 face=normalize(N+(across*dx+vec3(0.,dy,0.))*(1.-.27*pack));
        float sunlight=clamp(dot(face,key)+.157*flutes-.142*veinField.x+.138*rock,0.,1.);
        float vein=clamp(.911+.42*rock+.314*terrace+.149*fissures.x,.517,1.215);
        float shade=clamp(1.-.235*sharp-.23*max(0.,flutes)-.15*abs(ledges.y),.486,1.);
        vec3 slab=vec3(.071,.098,.141)*vein*shade;
        vec3 snow=vec3(.322,.443,.602)*(.978-.194*rock+.089*terrace)*(.66+.34*shade);
        vec3 day=mix(slab,snow,pack);
        day+=vec3(.94,.762,.572)*sunlight*mix(.217*vein,.816,pack)*(.672+.328*shade);
        vec3 moon=mix(vec3(.004,.01,.019)*vein,vec3(.045,.083,.131),pack);
        moon+=vec3(.113,.165,.217)*sunlight*(.23+.72*pack);
