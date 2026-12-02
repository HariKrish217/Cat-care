
import { Link } from "react-router-dom";

function Home() {
    return (
        <main className="home">
            <section className="hero">
                <div className="hero-content">
                    <p className="hero-label">WELCOME TO CATCARE</p>

                    <h1>
                        Better knowledge.
                        <br />
                        Happier cats.
                    </h1>

                    <p>
                        Explore practical guides, articles and
                        insights to help you give your cats
                        the care they deserve.
                    </p>

                    <Link to="/articles" className="hero-button">
                        Explore Articles
                    </Link>
                </div>
            </section>

            <section className="home-intro">
                <h2>Everything about better cat care</h2>

                <p>
                    Learn about nutrition, health, behaviour
                    and everyday cat care from our community.
                </p>
            </section>
        </main>
    );
}

export default Home;
