package com.pedro.fitchaadmin.client.repositories;

import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.pedro.fitchaadmin.client.entities.Client;

public interface ClientRepository extends JpaRepository<Client, Long> {
    Page<Client> findAllByDeletedAtIsNull(Pageable pageable);

    @Query("""
            SELECT c FROM Client c
            WHERE c.deletedAt IS NULL
              AND (
                  LOWER(COALESCE(c.name, '')) LIKE LOWER(CONCAT('%', :query, '%'))
                  OR LOWER(COALESCE(c.email, '')) LIKE LOWER(CONCAT('%', :query, '%'))
              )
            """)
    Page<Client> searchActive(@Param("query") String query, Pageable pageable);

    Optional<Client> findByIdAndDeletedAtIsNull(Long id);

    long countByDeletedAtIsNull();
}
