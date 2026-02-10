// 3D Network Background Animation
(function() {
    // Create canvas element
    const canvas = document.createElement('canvas');
    canvas.id = 'networkCanvas';
    document.body.prepend(canvas);
    
    const ctx = canvas.getContext('2d');
    let particles = [];
    let animationId;
    
    // Resize canvas to full screen
    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    
    // Particle class for 3D effect
    class Particle {
        constructor() {
            this.reset();
        }
        
        reset() {
            // 3D coordinates
            this.x = Math.random() * canvas.width;
            this.y = Math.random() * canvas.height;
            this.z = Math.random() * 1000; // Depth for 3D effect
            
            // Velocity
            this.vx = (Math.random() - 0.5) * 0.5;
            this.vy = (Math.random() - 0.5) * 0.5;
            this.vz = (Math.random() - 0.5) * 2;
            
            // Size based on depth
            this.baseSize = Math.random() * 2 + 1;
        }
        
        update() {
            // Update position
            this.x += this.vx;
            this.y += this.vy;
            this.z += this.vz;
            
            // Wrap around screen
            if (this.x < 0) this.x = canvas.width;
            if (this.x > canvas.width) this.x = 0;
            if (this.y < 0) this.y = canvas.height;
            if (this.y > canvas.height) this.y = 0;
            if (this.z < 0) this.z = 1000;
            if (this.z > 1000) this.z = 0;
        }
        
        // Get 2D projection with perspective
        getProjected() {
            const scale = 800 / (800 + this.z);
            return {
                x: this.x * scale + canvas.width * (1 - scale) / 2,
                y: this.y * scale + canvas.height * (1 - scale) / 2,
                scale: scale,
                size: this.baseSize * scale
            };
        }
        
        draw() {
            const proj = this.getProjected();
            const alpha = 0.3 + (1 - this.z / 1000) * 0.4; // Fade based on depth
            
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
            ctx.beginPath();
            ctx.arc(proj.x, proj.y, proj.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    // Initialize particles
    function initParticles() {
        particles = [];
        const particleCount = Math.min(Math.floor((canvas.width * canvas.height) / 8000), 150);
        for (let i = 0; i < particleCount; i++) {
            particles.push(new Particle());
        }
    }
    
    // Draw connections between close particles
    function drawConnections() {
        const maxDistance = 150;
        
        for (let i = 0; i < particles.length; i++) {
            const p1 = particles[i].getProjected();
            
            for (let j = i + 1; j < particles.length; j++) {
                const p2 = particles[j].getProjected();
                
                const dx = p1.x - p2.x;
                const dy = p1.y - p2.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                if (distance < maxDistance) {
                    // Calculate opacity based on distance and depth
                    const opacity = (1 - distance / maxDistance) * 0.3;
                    const avgZ = (particles[i].z + particles[j].z) / 2;
                    const depthFade = 1 - avgZ / 1000;
                    const finalOpacity = opacity * depthFade * 0.6;
                    
                    ctx.strokeStyle = `rgba(255, 255, 255, ${finalOpacity})`;
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.moveTo(p1.x, p1.y);
                    ctx.lineTo(p2.x, p2.y);
                    ctx.stroke();
                }
            }
        }
    }
    
    // Animation loop
    function animate() {
        // Clear canvas with transparency to show gradient background
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Draw connections first (behind particles)
        drawConnections();
        
        // Update and draw particles
        particles.forEach(particle => {
            particle.update();
            particle.draw();
        });
        
        animationId = requestAnimationFrame(animate);
    }
    
    // Initialize and start animation
    resizeCanvas();
    initParticles();
    animate();
    
    // Handle window resize
    let resizeTimeout;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
            resizeCanvas();
            initParticles();
        }, 200);
    });
    
    // Cleanup on page unload
    window.addEventListener('beforeunload', () => {
        if (animationId) {
            cancelAnimationFrame(animationId);
        }
    });
})();
